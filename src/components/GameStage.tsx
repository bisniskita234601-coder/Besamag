import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  MessageSquare,
  Send,
  Settings,
  Smile,
  Sparkles,
  Star,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import {
  MultiplayerPlayerState,
  PlayerProfile,
  PlayerSettings,
  RoomChatMessage,
  ScoreLogRecord,
} from '../../shared/types';
import { api, LevelWithQuestions } from '../lib/api';
import { audioEngine } from '../game/AudioEngine';
import { WorldEngine } from '../game/WorldEngine';
import { mpClient } from '../lib/multiplayer';
import { AnalogJoystick } from './AnalogJoystick';

interface GameStageProps {
  level: LevelWithQuestions;
  roomId: string;
  user: PlayerProfile;
  settings: PlayerSettings;
  onUserUpdate: (user: PlayerProfile) => void;
  onScoreRecorded: (log: ScoreLogRecord) => void;
  onOpenSettings: () => void;
  onExit: () => void;
  onNextLevel: (nextLevelId: number) => void;
}

export function GameStage({
  level,
  roomId,
  user,
  settings,
  onUserUpdate,
  onScoreRecorded,
  onOpenSettings,
  onExit,
  onNextLevel,
}: GameStageProps) {
  const canvasMountRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<WorldEngine | null>(null);
  const userRef = useRef(user);
  userRef.current = user;

  const [shardsCollected, setShardsCollected] = useState(0);
  const [solvedKiosks, setSolvedKiosks] = useState<number[]>([]);
  const [answersMap, setAnswersMap] = useState<Record<string, number>>({});
  const [nearKiosk, setNearKiosk] = useState<number | null>(null);
  const [nearPortal, setNearPortal] = useState(false);
  const [portalUnlocked, setPortalUnlocked] = useState(false);

  const [activeQuizIndex, setActiveQuizIndex] = useState<number | null>(null);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [quizFeedback, setQuizFeedback] = useState<{
    correct: boolean;
    correctIndex: number;
    explanation: string;
  } | null>(null);
  const [checkingQuiz, setCheckingQuiz] = useState(false);

  const [showMaterial, setShowMaterial] = useState(false);
  const [dockOpen, setDockOpen] = useState(true);
  const [chatOpen, setChatOpen] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [chatMessages, setChatMessages] = useState<RoomChatMessage[]>([]);
  const [roomPlayers, setRoomPlayers] = useState<MultiplayerPlayerState[]>([]);
  const [submittingLevel, setSubmittingLevel] = useState(false);
  const [levelResult, setLevelResult] = useState<{
    passed: boolean;
    correctCount: number;
    totalQuestions: number;
    accuracyPercent: number;
    stars: number;
    levelScore: number;
  } | null>(null);

  // Initialize 3D world once per level
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    audioEngine.startBgm();

    const engine = new WorldEngine(
      mount,
      level,
      {
        displayName: userRef.current.displayName,
        kelas: userRef.current.kelas,
        customization: userRef.current.customization,
      },
      {
        onShardCollect: (count) => {
          setShardsCollected(count);
          audioEngine.playShard();
        },
        onNearKioskChange: (idx) => {
          setNearKiosk(idx);
        },
        onNearPortalChange: (near, unlocked) => {
          setNearPortal(near);
          setPortalUnlocked(unlocked);
        },
        onMoveEmit: (pos) => {
          mpClient.sendMove(pos);
        },
      }
    );
    engine.setGameSpeed(settings.gameSpeed);
    engineRef.current = engine;

    // Connect multiplayer WebSocket to room
    mpClient.connect(roomId);
    const unsub = mpClient.subscribe((evt) => {
      if (evt.type === 'room:state') {
        setRoomPlayers(evt.players);
        setChatMessages(evt.chat);
        engine.syncRemotePlayers(evt.players, evt.selfId);
      } else if (evt.type === 'player:joined') {
        setRoomPlayers((prev) => {
          if (prev.some((p) => p.id === evt.player.id)) return prev;
          return [...prev, evt.player];
        });
        engine.upsertRemotePlayer(evt.player, userRef.current.id);
      } else if (evt.type === 'player:updated') {
        setRoomPlayers((prev) =>
          prev.map((p) => (p.id === evt.player.id ? evt.player : p))
        );
        engine.upsertRemotePlayer(evt.player, userRef.current.id);
      } else if (evt.type === 'player:left') {
        setRoomPlayers((prev) => prev.filter((p) => p.id !== evt.playerId));
        engine.removeRemotePlayer(evt.playerId);
      } else if (evt.type === 'player:moved') {
        engine.moveRemotePlayer(evt);
      } else if (evt.type === 'player:emoted') {
        if (evt.playerId !== userRef.current.id) {
          engine.showEmoteOnPlayer(evt.playerId, evt.emote);
        }
      } else if (evt.type === 'chat:message') {
        setChatMessages((prev) => [...prev.slice(-49), evt.message]);
      }
    });

    return () => {
      unsub();
      engine.dispose();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [level.id, roomId]);

  // Keep gameSpeed synced live
  useEffect(() => {
    engineRef.current?.setGameSpeed(settings.gameSpeed);
  }, [settings.gameSpeed]);

  // Keep self avatar updated if profile changes
  useEffect(() => {
    engineRef.current?.updateSelfAvatar(user.displayName, user.kelas, user.customization);
  }, [user.displayName, user.kelas, user.customization]);

  // Lock 3D movement when modal/chat input is active
  useEffect(() => {
    const locked = activeQuizIndex !== null || showMaterial || levelResult !== null;
    engineRef.current?.setInputLocked(locked);
  }, [activeQuizIndex, showMaterial, levelResult]);

  // Keyboard shortcut 'E' for contextual interaction and 'H' to toggle bottom dock
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (
        document.activeElement &&
        ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName)
      ) {
        return;
      }
      if (e.code === 'KeyE') {
        if (activeQuizIndex === null && !showMaterial && !levelResult) {
          if (nearKiosk !== null) {
            openQuiz(nearKiosk);
          } else if (nearPortal && portalUnlocked) {
            handleFinishLevel();
          }
        }
      } else if (e.code === 'KeyH') {
        setDockOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const openQuiz = (kioskIdx: number) => {
    setActiveQuizIndex(kioskIdx);
    setSelectedOption(null);
    setQuizFeedback(null);
    mpClient.sendStatus('quiz');
    audioEngine.playClick();
  };

  const activeQuestion =
    activeQuizIndex !== null
      ? level.questions.find((q) => q.kioskIndex === activeQuizIndex) || level.questions[activeQuizIndex]
      : null;

  const handleCheckAnswer = async () => {
    if (!activeQuestion || selectedOption === null) return;
    setCheckingQuiz(true);
    try {
      const res = await api.checkQuizAnswer(activeQuestion.id, selectedOption);
      setQuizFeedback(res);
      setAnswersMap((prev) => ({ ...prev, [activeQuestion.id]: selectedOption }));

      if (res.correct) {
        audioEngine.playCorrect();
      } else {
        audioEngine.playWrong();
      }

      if (activeQuizIndex !== null && !solvedKiosks.includes(activeQuizIndex)) {
        const nextSolved = [...solvedKiosks, activeQuizIndex];
        setSolvedKiosks(nextSolved);
        engineRef.current?.markKioskSolved(activeQuizIndex);
        if (nextSolved.length >= Math.min(level.questions.length, 4)) {
          setPortalUnlocked(true);
          audioEngine.playPortalUnlock();
        }
      }
    } catch {
      audioEngine.playWrong();
    } finally {
      setCheckingQuiz(false);
    }
  };

  const handleCloseQuiz = () => {
    setActiveQuizIndex(null);
    setQuizFeedback(null);
    setSelectedOption(null);
    mpClient.sendStatus('exploring');
  };

  const handleFinishLevel = async () => {
    if (submittingLevel) return;
    setSubmittingLevel(true);
    try {
      const res = await api.submitLevelProgress({
        levelId: level.id,
        answers: answersMap,
        shardsCollected,
      });
      onUserUpdate(res.user);
      onScoreRecorded(res.scoreLog);
      setLevelResult({
        passed: res.passed,
        correctCount: res.correctCount,
        totalQuestions: res.totalQuestions,
        accuracyPercent: res.accuracyPercent,
        stars: res.stars,
        levelScore: res.levelScore,
      });
      mpClient.sendStatus('completed');
      audioEngine.playPortalUnlock();
    } finally {
      setSubmittingLevel(false);
    }
  };

  const handleEmote = (emote: 'wave' | 'cheer' | 'idea') => {
    mpClient.sendEmote(emote);
    engineRef.current?.showEmoteOnPlayer('self', emote);
    audioEngine.playEmote();
  };

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    mpClient.sendChat(chatInput);
    setChatInput('');
  };

  const setTouchDir = (x: number, z: number) => {
    engineRef.current?.setTouchMove(x, z);
  };

  return (
    <div className="fixed inset-0 bg-[#E0F2FE] overflow-hidden select-none">
      {/* Dedicated isolated WebGL canvas mount */}
      <div ref={canvasMountRef} className="w-full h-full" />

      {/* Minimal Top-Left HUD Badge (Solid crisp rgba surface, NO backdrop-blur over WebGL) */}
      <div className="fixed top-4 left-4 right-4 z-20 flex items-center justify-between pointer-events-none gap-3">
        <div className="pointer-events-auto bg-[#0F172A]/88 text-white rounded-xl px-4 py-2.5 flex items-center gap-3.5 border border-white/15">
          <button
            type="button"
            onClick={() => {
              audioEngine.playClick();
              onExit();
            }}
            className="hover:text-[#38BDF8] transition-colors inline-flex items-center gap-1 text-xs font-semibold cursor-pointer whitespace-nowrap"
          >
            <ArrowLeft className="w-4 h-4" />
            Menu
          </button>
          <span className="h-4 w-px bg-white/20" aria-hidden="true" />
          <div className="text-xs sm:text-sm leading-tight">
            <span className="font-display font-bold">
              Level {level.id}: {level.title}
            </span>
            <span className="hidden md:inline text-slate-300 ml-2">
              · {level.subtitle}
            </span>
          </div>
        </div>

        <div className="pointer-events-auto bg-[#0F172A]/88 text-white rounded-xl px-4 py-2.5 flex items-center gap-4 text-xs sm:text-sm border border-white/15 tabular-nums">
          <span className="inline-flex items-center gap-1.5 font-semibold text-[#34D399]">
            <CheckCircle2 className="w-4 h-4" />
            {solvedKiosks.length}/{level.questions.length}
          </span>
          <span className="inline-flex items-center gap-1.5 font-semibold text-[#FBBF24]">
            <Sparkles className="w-4 h-4" />
            {shardsCollected}
          </span>
          <span className="inline-flex items-center gap-1.5 font-semibold text-[#7DD3FC]">
            <Users className="w-4 h-4" />
            {Math.max(1, roomPlayers.length)}
          </span>
        </div>
      </div>

      {/* Contextual Interaction Prompt when near a Kiosk or Portal */}
      {activeQuizIndex === null && !showMaterial && !levelResult && (nearKiosk !== null || nearPortal) && (
        <div className="fixed bottom-28 left-1/2 -translate-x-1/2 z-20">
          {nearKiosk !== null ? (
            <button
              type="button"
              onClick={() => openQuiz(nearKiosk)}
              className="h-11 px-5 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white font-semibold text-sm shadow-lg inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
            >
              {solvedKiosks.includes(nearKiosk) ? 'Ulas Pos Kuis' : 'Buka Pos Kuis'} #{nearKiosk + 1} (E)
            </button>
          ) : portalUnlocked ? (
            <button
              type="button"
              disabled={submittingLevel}
              onClick={handleFinishLevel}
              className="h-11 px-5 rounded-xl bg-[#059669] hover:bg-[#047857] text-white font-semibold text-sm shadow-lg inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
            >
              {submittingLevel ? 'Menyimpan Skor...' : 'Masuk Portal & Rekam Skor (E)'}
            </button>
          ) : (
            <div className="px-4 py-2.5 rounded-xl bg-[#0F172A]/88 text-white text-xs font-medium border border-white/15">
              Selesaikan semua 4 pos kuis terlebih dahulu untuk mengaktifkan portal ({solvedKiosks.length}/4).
            </div>
          )}
        </div>
      )}

      {/* Analog Joystick Control (replaces directional arrow buttons) */}
      <div className="fixed bottom-24 left-4 md:bottom-8 md:left-8 z-20 flex flex-col items-center gap-1.5">
        <AnalogJoystick
          size={112}
          onMove={(x, z) => {
            setTouchDir(x, z);
          }}
        />
        <span className="text-[11px] font-semibold text-white bg-[#0F172A]/78 px-2 py-0.5 rounded-md border border-white/15">
          Analog
        </span>
      </div>

      {/* Jump Button for Touch & Quick Click */}
      <button
        type="button"
        onPointerDown={(e) => {
          e.stopPropagation();
          engineRef.current?.triggerJump();
          audioEngine.playJump();
        }}
        className="fixed bottom-28 right-4 md:bottom-10 md:right-8 z-20 h-14 w-14 rounded-full bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs font-bold border-2 border-white/85 shadow-md flex items-center justify-center touch-none cursor-pointer"
      >
        Lompat
      </button>

      {/* Collapsible Compact Bottom Control Dock (Cinema/Zen Mode Compliant) */}
      <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center max-w-[min(940px,94vw)] w-auto">
        <button
          type="button"
          onClick={() => setDockOpen((v) => !v)}
          className="mb-1 px-3 py-1 rounded-t-lg bg-[#0F172A]/88 text-white text-[11px] font-medium inline-flex items-center gap-1 border border-white/15 cursor-pointer"
        >
          {dockOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
          {dockOpen ? 'Sembunyikan Panel' : 'Tampilkan Panel'}
        </button>

        {dockOpen && (
          <div className="bg-[#0F172A]/90 text-white border border-white/15 rounded-2xl px-3 py-2 flex flex-wrap items-center justify-center gap-2">
            <span className="hidden lg:inline text-[11px] text-slate-300 px-2">
              Analog Jalan · Sentuh Layar Lihat Sekitar · E Interaksi
            </span>
            <span className="hidden lg:inline h-4 w-px bg-white/15" aria-hidden="true" />

            {/* Emotes */}
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => handleEmote('wave')}
                className="h-9 px-2.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-medium inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
              >
                <Smile className="w-3.5 h-3.5 text-[#38BDF8]" />
                Halo
              </button>
              <button
                type="button"
                onClick={() => handleEmote('cheer')}
                className="h-9 px-2.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-medium cursor-pointer whitespace-nowrap"
              >
                Mantap
              </button>
              <button
                type="button"
                onClick={() => handleEmote('idea')}
                className="h-9 px-2.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-medium cursor-pointer whitespace-nowrap"
              >
                Aha!
              </button>
            </div>

            <span className="h-4 w-px bg-white/15" aria-hidden="true" />

            <button
              type="button"
              onClick={() => setChatOpen((v) => !v)}
              className={`h-9 px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                chatOpen ? 'bg-[#0284C7] text-white' : 'bg-white/10 hover:bg-white/20 text-white'
              }`}
            >
              <MessageSquare className="w-3.5 h-3.5" />
              Obrolan
            </button>

            <button
              type="button"
              onClick={() => setShowMaterial(true)}
              className="h-9 px-3 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <BookOpen className="w-3.5 h-3.5" />
              Materi
            </button>

            <button
              type="button"
              onClick={onOpenSettings}
              className="h-9 px-3 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Settings className="w-3.5 h-3.5" />
              Pengaturan
            </button>

            {solvedKiosks.length >= level.questions.length && (
              <button
                type="button"
                disabled={submittingLevel}
                onClick={handleFinishLevel}
                className="h-9 px-3 rounded-lg bg-[#059669] hover:bg-[#047857] text-xs font-semibold text-white cursor-pointer whitespace-nowrap"
              >
                Selesai &amp; Simpan
              </button>
            )}
          </div>
        )}
      </div>

      {/* Room Multiplayer Chat Drawer (Bottom-Right when toggled) */}
      {chatOpen && (
        <div className="fixed bottom-24 right-4 z-30 w-[min(320px,90vw)] bg-[#0F172A]/95 text-white border border-white/15 rounded-2xl overflow-hidden flex flex-col max-h-[360px]">
          <div className="px-4 py-2.5 border-b border-white/15 flex items-center justify-between text-xs font-semibold">
            <span>Obrolan Ruang ({roomId})</span>
            <button type="button" onClick={() => setChatOpen(false)} className="cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto p-3 space-y-2 text-xs min-h-[140px]">
            {chatMessages.length === 0 ? (
              <p className="text-slate-400 text-center py-6">Belum ada pesan. Sapa temanmu!</p>
            ) : (
              chatMessages.map((m) => (
                <div key={m.id} className="bg-white/10 rounded-lg px-2.5 py-1.5">
                  <span className="font-semibold text-[#7DD3FC]">{m.displayName}</span>
                  <span className="text-slate-400 ml-1">({m.kelas})</span>
                  <p className="text-slate-100 mt-0.5 break-words">{m.text}</p>
                </div>
              ))
            )}
          </div>
          <form onSubmit={handleSendChat} className="p-2 border-t border-white/15 flex gap-2">
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              maxLength={160}
              placeholder="Tulis pesan..."
              className="flex-1 h-9 px-3 rounded-lg bg-white/10 text-white placeholder-slate-400 text-xs focus:outline-none focus:ring-1 focus:ring-[#38BDF8]"
            />
            <button
              type="submit"
              className="h-9 px-3 rounded-lg bg-[#0284C7] hover:bg-[#0369A1] text-white cursor-pointer"
              aria-label="Kirim pesan"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      )}

      {/* Interactive Quiz Modal */}
      {activeQuestion && (
        <div className="fixed inset-0 z-40 bg-[#0F172A]/68 flex items-center justify-center p-4">
          <div className="bg-white border border-[#DCE5F0] rounded-2xl max-w-xl w-full p-6 md:p-7 space-y-5 max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-medium text-[#64748B]">
                  Pos Kuis {(activeQuizIndex ?? 0) + 1} · {level.subtitle} · {activeQuestion.difficulty}
                </p>
                <h3 className="font-display text-lg md:text-xl font-bold text-[#0F172A] mt-1 leading-snug">
                  {activeQuestion.prompt}
                </h3>
              </div>
              <button
                type="button"
                onClick={handleCloseQuiz}
                className="w-8 h-8 rounded-lg hover:bg-[#F1F5F9] flex items-center justify-center text-[#475569] cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2.5">
              {activeQuestion.options.map((opt, idx) => {
                const isSelected = selectedOption === idx;
                const showCorrect = quizFeedback && resIsCorrect(idx, quizFeedback.correctIndex);
                const showWrong = quizFeedback && isSelected && !quizFeedback.correct;

                let cls = 'border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] text-[#0F172A]';
                if (showCorrect) cls = 'border-[#059669] bg-[#ECFDF5] text-[#065F46]';
                else if (showWrong) cls = 'border-[#DC2626] bg-[#FEF2F2] text-[#991B1B]';
                else if (isSelected) cls = 'border-[#0284C7] bg-[#F0F9FF] text-[#0C4A6E]';

                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={Boolean(quizFeedback)}
                    onClick={() => {
                      setSelectedOption(idx);
                      audioEngine.playClick();
                    }}
                    className={`w-full text-left p-3.5 rounded-xl border text-sm font-medium transition-colors flex items-start gap-3 cursor-pointer disabled:cursor-default ${cls}`}
                  >
                    <span className="font-mono text-xs font-bold mt-0.5 shrink-0">
                      {String.fromCharCode(65 + idx)}.
                    </span>
                    <span className="flex-1">{opt}</span>
                  </button>
                );
              })}
            </div>

            {!quizFeedback && (
              <p className="text-xs text-[#64748B]">Petunjuk: {activeQuestion.hint}</p>
            )}

            {quizFeedback && (
              <div
                className={`p-4 rounded-xl border text-sm space-y-1 ${
                  quizFeedback.correct
                    ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]'
                    : 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
                }`}
              >
                <p className="font-bold inline-flex items-center gap-1.5">
                  {quizFeedback.correct ? (
                    <>
                      <CheckCircle2 className="w-4 h-4" /> Jawaban Benar! (+200 poin)
                    </>
                  ) : (
                    <>
                      <XCircle className="w-4 h-4" /> Kurang tepat, pelajari penjelasannya:
                    </>
                  )}
                </p>
                <p className="text-xs leading-relaxed opacity-95">{quizFeedback.explanation}</p>
              </div>
            )}

            <div className="flex justify-end gap-3 pt-2 border-t border-[#E2E8F0]">
              {!quizFeedback ? (
                <button
                  type="button"
                  disabled={selectedOption === null || checkingQuiz}
                  onClick={handleCheckAnswer}
                  className="h-10 px-5 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] disabled:opacity-50 text-white text-sm font-semibold cursor-pointer"
                >
                  {checkingQuiz ? 'Memeriksa...' : 'Periksa Jawaban'}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleCloseQuiz}
                  className="h-10 px-5 rounded-xl bg-[#059669] hover:bg-[#047857] text-white text-sm font-semibold cursor-pointer"
                >
                  Lanjut Eksplorasi
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Study Material Sheet Modal */}
      {showMaterial && (
        <div className="fixed inset-0 z-40 bg-[#0F172A]/68 flex items-center justify-center p-4">
          <div className="bg-white border border-[#DCE5F0] rounded-2xl max-w-2xl w-full p-6 md:p-8 space-y-5 max-h-[88vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs text-[#64748B]">
                  Materi Informatika · Level {level.id} · {level.gradeTag}
                </p>
                <h3 className="font-display text-2xl font-bold text-[#0F172A] mt-0.5">
                  {level.subtitle}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowMaterial(false)}
                className="w-9 h-9 rounded-lg hover:bg-[#F1F5F9] flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-5">
              {level.materials.map((sec, i) => (
                <div key={i} className="space-y-2 border-t border-[#E2E8F0] pt-4 first:border-t-0 first:pt-0">
                  <h4 className="font-display text-base font-bold text-[#0F172A]">{sec.title}</h4>
                  <p className="text-sm text-[#475569] leading-relaxed">{sec.summary}</p>
                  <ul className="list-disc pl-5 space-y-1.5 text-sm text-[#334155]">
                    {sec.keyPoints.map((pt, j) => (
                      <li key={j}>{pt}</li>
                    ))}
                  </ul>
                  {sec.example && (
                    <p className="text-xs text-[#0369A1] bg-[#F0F9FF] rounded-lg px-3 py-2 mt-2">
                      <strong>Contoh:</strong> {sec.example}
                    </p>
                  )}
                </div>
              ))}
            </div>
            <div className="flex justify-end pt-2 border-t border-[#E2E8F0]">
              <button
                type="button"
                onClick={() => setShowMaterial(false)}
                className="h-10 px-5 rounded-xl bg-[#0284C7] text-white text-sm font-semibold cursor-pointer"
              >
                Kembali ke Dunia 3D
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Level Result Summary Modal */}
      {levelResult && (
        <div className="fixed inset-0 z-50 bg-[#0F172A]/72 flex items-center justify-center p-4">
          <div className="bg-white border border-[#DCE5F0] rounded-2xl max-w-md w-full p-7 text-center space-y-5">
            <div className="flex justify-center gap-1.5">
              {[0, 1, 2].map((i) => (
                <Star
                  key={i}
                  className={`w-9 h-9 ${
                    i < levelResult.stars ? 'fill-[#F59E0B] text-[#F59E0B]' : 'text-[#CBD5E1]'
                  }`}
                />
              ))}
            </div>
            <div>
              <h3 className="font-display text-2xl font-bold text-[#0F172A]">
                {levelResult.passed ? 'Level Selesai!' : 'Ayo Coba Lagi'}
              </h3>
              <p className="text-sm text-[#475569] mt-1">
                {level.title} · {level.subtitle}
              </p>
            </div>
            <div className="grid grid-cols-3 gap-3 py-4 border-y border-[#E2E8F0]">
              <div>
                <p className="text-xs text-[#64748B]">Jawaban Benar</p>
                <p className="font-mono text-lg font-bold tabular-nums text-[#0F172A]">
                  {levelResult.correctCount}/{levelResult.totalQuestions}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#64748B]">Akurasi</p>
                <p className="font-mono text-lg font-bold tabular-nums text-[#059669]">
                  {levelResult.accuracyPercent}%
                </p>
              </div>
              <div>
                <p className="text-xs text-[#64748B]">Skor Level</p>
                <p className="font-mono text-lg font-bold tabular-nums text-[#0284C7]">
                  +{levelResult.levelScore}
                </p>
              </div>
            </div>
            <p className="text-xs text-[#64748B]">
              Skor otomatis tersimpan ke Papan Peringkat dan antrean rekap Google Sheets.
            </p>
            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <button
                type="button"
                onClick={onExit}
                className="h-11 px-5 rounded-xl border border-[#CBD5E1] text-sm font-semibold text-[#334155] hover:bg-[#F8FAFC] cursor-pointer"
              >
                Menu Utama
              </button>
              {levelResult.passed && level.id < 5 && (
                <button
                  type="button"
                  onClick={() => onNextLevel(level.id + 1)}
                  className="h-11 px-5 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white text-sm font-semibold cursor-pointer"
                >
                  Lanjut Level {level.id + 1}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function resIsCorrect(idx: number, correctIndex: number): boolean {
  return idx === correctIndex;
}
