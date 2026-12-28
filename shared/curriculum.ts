import { GameLevelMeta, QuizQuestionPublic } from './types';

export interface QuizQuestionServer extends QuizQuestionPublic {
  levelId: number;
  correctIndex: number;
  explanation: string;
}

export const GAME_LEVELS: GameLevelMeta[] = [
  {
    id: 1,
    slug: 'berpikir-komputasional',
    title: 'Kampus Logika',
    subtitle: 'Berpikir Komputasional',
    gradeTag: 'Kelas 7 SMP/MTs',
    topic: 'Dekomposisi, Pola, Abstraksi & Algoritma',
    theme: 'logic',
    accentHex: '#0284C7',
    groundHex: '#DCE8F2',
    skyTopHex: '#38BDF8',
    skyHorizonHex: '#E0F2FE',
    fogHex: '#D8EEFB',
    questionCount: 4,
    passingScorePercent: 50,
    materials: [
      {
        title: 'Empat Pilar Berpikir Komputasional',
        summary:
          'Berpikir komputasional membantu kita memecahkan masalah kompleks secara runtut seperti ilmuwan komputer, bahkan tanpa memakai laptop.',
        keyPoints: [
          'Dekomposisi: memecah masalah besar menjadi bagian kecil yang mudah ditangani.',
          'Pengenalan Pola: menemukan kesamaan atau tren agar solusi dapat dipakai ulang.',
          'Abstraksi: menyaring detail yang tidak penting dan fokus pada inti persoalan.',
          'Algoritma: menyusun langkah-langkah penyelesaian secara logis dan berurutan.',
        ],
        example: 'Membuat nasi goreng: siapkan bumbu, panaskan minyak, tumis, masukkan nasi, aduk rata.',
      },
      {
        title: 'Representasi Data Biner',
        summary:
          'Komputer menyimpan seluruh angka, huruf, dan gambar hanya menggunakan dua simbol: 0 dan 1 (bit).',
        keyPoints: [
          '1 byte = 8 bit (dapat mewakili 256 kombinasi nilai).',
          'Nilai tempat biner dari kanan ke kiri: 1, 2, 4, 8, 16, 32...',
          'Contoh: biner 1010 = (1×8) + (0×4) + (1×2) + (0×1) = 10 desimal.',
        ],
      },
    ],
  },
  {
    id: 2,
    slug: 'sistem-komputer',
    title: 'Pulau Perangkat Keras',
    subtitle: 'Sistem Komputer',
    gradeTag: 'Kelas 7–8 SMP/MTs',
    topic: 'Hardware, Software & Brainware',
    theme: 'hardware',
    accentHex: '#D97706',
    groundHex: '#E6E2D8',
    skyTopHex: '#60A5FA',
    skyHorizonHex: '#FEF3C7',
    fogHex: '#EFECE3',
    questionCount: 4,
    passingScorePercent: 50,
    materials: [
      {
        title: 'Tiga Komponen Utama Sistem Komputer',
        summary:
          'Komputer hanya dapat bekerja optimal jika perangkat keras, perangkat lunak, dan pengguna saling terhubung.',
        keyPoints: [
          'Hardware (Perangkat Keras): komponen fisik seperti CPU, RAM, SSD, keyboard, dan monitor.',
          'Software (Perangkat Lunak): program instruksi seperti sistem operasi (Linux, Windows) dan aplikasi.',
          'Brainware: manusia yang mengoperasikan, merancang, dan mengelola sistem komputer.',
        ],
      },
      {
        title: 'Perbedaan RAM dan Penyimpanan (SSD/HDD)',
        summary:
          'CPU mengolah instruksi dengan cepat menggunakan memori sementara sebelum disimpan permanen.',
        keyPoints: [
          'CPU (Central Processing Unit): otak komputer yang mengeksekusi perhitungan aritmetika dan logika.',
          'RAM bersifat volatile — isinya hilang saat komputer dimatikan.',
          'SSD/HDD bersifat non-volatile — menyimpan file dan sistem operasi secara permanen.',
        ],
        example: 'RAM itu seperti meja kerja saat belajar, sedangkan SSD adalah rak buku tempat menyimpan buku.',
      },
    ],
  },
  {
    id: 3,
    slug: 'jaringan-komputer',
    title: 'Jembatan Skybridge',
    subtitle: 'Jaringan Komputer & Internet',
    gradeTag: 'Kelas 8 SMP/MTs',
    topic: 'LAN, WAN, IP Address & Keamanan',
    theme: 'network',
    accentHex: '#0D9488',
    groundHex: '#D8EBE9',
    skyTopHex: '#0EA5E9',
    skyHorizonHex: '#CCFBF1',
    fogHex: '#D5F0EC',
    questionCount: 4,
    passingScorePercent: 50,
    materials: [
      {
        title: 'Jenis Jaringan Berdasarkan Jangkauan',
        summary:
          'Jaringan komputer menghubungkan dua atau lebih perangkat agar bisa berbagi data, printer, atau koneksi internet.',
        keyPoints: [
          'PAN (Personal Area Network): jarak sangat dekat, contoh Bluetooth headset ke ponsel.',
          'LAN (Local Area Network): area terbatas seperti lab komputer sekolah atau kantor.',
          'MAN (Metropolitan Area Network): antar gedung dalam satu kota.',
          'WAN (Wide Area Network): antar kota, negara, hingga seluruh dunia (Internet).',
        ],
      },
      {
        title: 'Perangkat & Protokol Penting',
        summary:
          'Data di internet dikirim dalam bentuk paket-paket kecil melalui alamat IP dan protokol yang aman.',
        keyPoints: [
          'Router mengarahkan paket data antar jaringan berbeda (misalnya LAN sekolah ke Internet).',
          'IP Address adalah alamat unik setiap perangkat dalam jaringan.',
          'HTTPS mengenkripsi komunikasi web agar kata sandi dan data pribadi terlindungi.',
        ],
      },
    ],
  },
  {
    id: 4,
    slug: 'algoritma-pemrograman',
    title: 'Arena Kode',
    subtitle: 'Algoritma & Pemrograman',
    gradeTag: 'Kelas 8–9 SMP/MTs',
    topic: 'Flowchart, Variabel, Percabangan & Loop',
    theme: 'algorithm',
    accentHex: '#4F46E5',
    groundHex: '#E1E5F2',
    skyTopHex: '#3B82F6',
    skyHorizonHex: '#E0E7FF',
    fogHex: '#DCE3F5',
    questionCount: 4,
    passingScorePercent: 50,
    materials: [
      {
        title: 'Simbol Dasar Flowchart',
        summary:
          'Diagram alir (flowchart) memvisualisasikan urutan logika program sebelum ditulis menjadi kode.',
        keyPoints: [
          'Oval (Terminator): menandai titik Mulai (Start) dan Selesai (End).',
          'Jajar Genjang (Input/Output): membaca masukan pengguna atau menampilkan hasil.',
          'Persegi Panjang (Process): menghitung rumus atau mengubah nilai variabel.',
          'Belah Ketupat (Decision): mengambil keputusan Ya/Tidak berdasarkan kondisi.',
        ],
      },
      {
        title: 'Percabangan dan Perulangan (Loop)',
        summary:
          'Program menjadi cerdas ketika mampu memilih jalur berbeda dan mengulang tugas otomatis.',
        keyPoints: [
          'Variabel adalah wadah penyimpanan data yang nilainya bisa berubah, contoh: skor = 100.',
          'IF–ELSE memilih instruksi berdasarkan kondisi benar (true) atau salah (false).',
          'Loop (FOR / WHILE) mengulang blok kode tanpa menulis ulang baris yang sama.',
        ],
      },
    ],
  },
  {
    id: 5,
    slug: 'analisis-data-literasi',
    title: 'Observatorium Data',
    subtitle: 'Analisis Data & Literasi Digital',
    gradeTag: 'Kelas 9 SMP/MTs',
    topic: 'Spreadsheet, Grafik & Etika Siber',
    theme: 'data',
    accentHex: '#059669',
    groundHex: '#DCECE4',
    skyTopHex: '#0284C7',
    skyHorizonHex: '#D1FAE5',
    fogHex: '#D8EFE4',
    questionCount: 4,
    passingScorePercent: 50,
    materials: [
      {
        title: 'Fungsi Dasar Pengolah Angka (Spreadsheet)',
        summary:
          'Google Sheets dan Excel mengolah tabel nilai, survei kelas, dan laporan otomatis menggunakan rumus.',
        keyPoints: [
          'Setiap rumus wajib diawali tanda sama dengan (=).',
          '=SUM(B2:B10) menjumlahkan data; =AVERAGE(B2:B10) menghitung rata-rata.',
          '=MAX() mencari nilai tertinggi; =MIN() mencari nilai terendah; =IF() memberi predikat otomatis.',
        ],
      },
      {
        title: 'Keamanan & Etika Digital (Digital Citizenship)',
        summary:
          'Menjadi warga digital yang cerdas berarti melindungi privasi dan menghormati sesama di ruang daring.',
        keyPoints: [
          'Gunakan kata sandi kuat (kombinasi huruf besar, kecil, angka, simbol) dan aktifkan 2FA.',
          'Waspadai phishing: tautan atau pesan palsu yang memancing data pribadi/OTP.',
          'Verifikasi sumber berita sebelum membagikan ulang untuk mencegah hoaks.',
        ],
      },
    ],
  },
];

export const QUIZ_BANK: QuizQuestionServer[] = [
  // Level 1: Berpikir Komputasional
  {
    id: 'l1-q1',
    levelId: 1,
    kioskIndex: 0,
    difficulty: 'Mudah',
    prompt:
      'Memecah masalah besar seperti merencanakan kegiatan pentas seni sekolah menjadi tugas tim dekorasi, acara, dan konsumsi disebut pilar apa?',
    options: ['Dekomposisi', 'Abstraksi', 'Enkripsi', 'Kompilasi'],
    correctIndex: 0,
    hint: 'Ingat kata kunci "memecah menjadi bagian kecil".',
    explanation:
      'Dekomposisi adalah proses memecah masalah kompleks menjadi sub-masalah kecil agar lebih mudah dikelola dan diselesaikan.',
  },
  {
    id: 'l1-q2',
    levelId: 1,
    kioskIndex: 1,
    difficulty: 'Sedang',
    prompt: 'Berapakah nilai bilangan desimal dari bilangan biner 1011₂?',
    options: ['9', '10', '11', '13'],
    correctIndex: 2,
    hint: 'Hitung (1×8) + (0×4) + (1×2) + (1×1).',
    explanation: '1011₂ = 8 + 0 + 2 + 1 = 11 dalam sistem desimal.',
  },
  {
    id: 'l1-q3',
    levelId: 1,
    kioskIndex: 2,
    difficulty: 'Mudah',
    prompt:
      'Saat membuat peta jalur transportasi umum, nama setiap toko kecil dihilangkan dan hanya ditampilkan jalur serta stasiun utama. Proses ini menerapkan konsep?',
    options: ['Perulangan', 'Abstraksi', 'Rekursi', 'Debugging'],
    correctIndex: 1,
    hint: 'Fokus pada informasi penting dan mengabaikan detail yang tidak relevan.',
    explanation:
      'Abstraksi menyaring detail yang tidak penting sehingga pengguna lebih mudah memahami inti persoalan atau peta.',
  },
  {
    id: 'l1-q4',
    levelId: 1,
    kioskIndex: 3,
    difficulty: 'Sedang',
    prompt: 'Manakah yang merupakan urutan langkah logis (algoritma) yang paling tepat untuk menemukan nilai terbesar dari tiga angka A, B, dan C?',
    options: [
      'Langsung cetak angka C tanpa membandingkan.',
      'Tetapkan maks = A, bandingkan dengan B (ganti jika lebih besar), lalu bandingkan dengan C.',
      'Jumlahkan ketiga angka lalu bagi dua.',
      'Hapus angka A sebelum memeriksa B dan C.',
    ],
    correctIndex: 1,
    hint: 'Kita perlu variabel pembanding sementara yang diperbarui bila menemukan angka lebih besar.',
    explanation:
      'Menyimpan kandidat nilai terbesar lalu membandingkannya satu per satu menjamin hasil selalu akurat untuk kombinasi angka apa pun.',
  },

  // Level 2: Sistem Komputer
  {
    id: 'l2-q1',
    levelId: 2,
    kioskIndex: 0,
    difficulty: 'Mudah',
    prompt:
      'Komponen komputer yang berfungsi sebagai otak pemroses instruksi logika dan perhitungan aritmetika adalah?',
    options: ['Monitor', 'CPU (Processor)', 'Power Supply', 'Scanner'],
    correctIndex: 1,
    hint: 'Singkatan dari Central Processing Unit.',
    explanation:
      'CPU (Central Processing Unit) memproses seluruh instruksi program melalui unit ALU (perhitungan) dan CU (kendali).',
  },
  {
    id: 'l2-q2',
    levelId: 2,
    kioskIndex: 1,
    difficulty: 'Sedang',
    prompt: 'Mengapa dokumen yang belum disimpan (Save) bisa hilang ketika listrik padam mendadak?',
    options: [
      'Karena dokumen sementara masih berada di RAM yang bersifat volatile.',
      'Karena SSD selalu menghapus semua file saat mati.',
      'Karena monitor menyimpan data gambar terlalu lama.',
      'Karena keyboard kehilangan koneksi.',
    ],
    correctIndex: 0,
    hint: 'Memori kerja utama memerlukan aliran listrik agar data tetap tersimpan.',
    explanation:
      'RAM bersifat volatile (sementara), sehingga data hilang jika daya listrik terputus sebelum disimpan ke SSD/HDD.',
  },
  {
    id: 'l2-q3',
    levelId: 2,
    kioskIndex: 2,
    difficulty: 'Mudah',
    prompt: 'Manakah kelompok perangkat berikut yang seluruhnya termasuk perangkat keluaran (Output Device)?',
    options: [
      'Keyboard, Mouse, Mikrofon',
      'Monitor, Printer, Speaker',
      'Scanner, Webcam, Monitor',
      'Mouse, Speaker, Flashdisk',
    ],
    correctIndex: 1,
    hint: 'Output menampilkan informasi visual, cetak, atau suara kepada pengguna.',
    explanation:
      'Monitor menghasilkan visual, printer menghasilkan cetakan fisik, dan speaker menghasilkan audio.',
  },
  {
    id: 'l2-q4',
    levelId: 2,
    kioskIndex: 3,
    difficulty: 'Tantangan',
    prompt: 'Apa peran utama Sistem Operasi (seperti Linux, Android, atau Windows) dalam sistem komputer?',
    options: [
      'Menggantikan listrik agar komputer menyala tanpa baterai.',
      'Mengelola sumber daya perangkat keras dan menjadi jembatan antara hardware dengan aplikasi.',
      'Menambah kapasitas fisik harddisk secara otomatis.',
      'Hanya digunakan untuk menggambar logo.',
    ],
    correctIndex: 1,
    hint: 'Sistem operasi adalah perangkat lunak inti yang mengatur CPU, memori, dan aplikasi.',
    explanation:
      'Sistem operasi mengatur penjadwalan CPU, alokasi memori, sistem file, dan menyediakan antarmuka agar aplikasi dapat memakai hardware.',
  },

  // Level 3: Jaringan Komputer & Internet
  {
    id: 'l3-q1',
    levelId: 3,
    kioskIndex: 0,
    difficulty: 'Mudah',
    prompt: 'Jaringan yang menghubungkan 30 komputer di dalam satu ruang laboratorium informatika sekolah termasuk jenis?',
    options: ['PAN', 'LAN', 'MAN', 'WAN'],
    correctIndex: 1,
    hint: 'Jaringan area lokal dalam satu gedung atau ruangan.',
    explanation:
      'LAN (Local Area Network) mencakup area lokal terbatas seperti laboratorium, ruang kelas, atau rumah.',
  },
  {
    id: 'l3-q2',
    levelId: 3,
    kioskIndex: 1,
    difficulty: 'Sedang',
    prompt: 'Perangkat jaringan yang bertugas menentukan rute pengiriman paket data antara jaringan sekolah dan internet disebut?',
    options: ['Projector', 'Router', 'Printer', 'Webcam'],
    correctIndex: 1,
    hint: 'Namanya berasal dari kata "route" (jalur).',
    explanation:
      'Router meneruskan dan memilih jalur terbaik bagi paket data untuk berpindah antar jaringan yang berbeda.',
  },
  {
    id: 'l3-q3',
    levelId: 3,
    kioskIndex: 2,
    difficulty: 'Mudah',
    prompt: 'Mengapa alamat situs perbankan dan login modern selalu diawali dengan https:// bukan http://?',
    options: [
      'Agar ukuran gambar situs menjadi dua kali lebih besar.',
      'Karena huruf "S" berarti Secure — data dienkripsi saat dikirim di jaringan.',
      'Agar situs hanya bisa dibuka di malam hari.',
      'Supaya komputer tidak memerlukan jaringan Wi-Fi.',
    ],
    correctIndex: 1,
    hint: 'Huruf S pada HTTPS menandakan keamanan dan enkripsi TLS/SSL.',
    explanation:
      'HTTPS mengenkripsi lalu lintas antara browser dan server sehingga informasi login dan data pribadi aman dari penyadapan.',
  },
  {
    id: 'l3-q4',
    levelId: 3,
    kioskIndex: 3,
    difficulty: 'Tantangan',
    prompt: 'Contoh penggunaan jaringan PAN (Personal Area Network) dalam kehidupan sehari-hari siswa adalah?',
    options: [
      'Menghubungkan earphone Bluetooth ke ponsel pintar milik sendiri.',
      'Menghubungkan server antar negara melalui kabel laut.',
      'Jaringan fiber optik antar gedung di satu kabupaten.',
      'Satelit komunikasi antar benua.',
    ],
    correctIndex: 0,
    hint: 'Personal berarti jangkauan sangat dekat di sekitar satu orang.',
    explanation:
      'PAN menghubungkan perangkat pribadi jarak dekat (sekitar beberapa meter), misalnya melalui Bluetooth atau NFC.',
  },

  // Level 4: Algoritma & Pemrograman
  {
    id: 'l4-q1',
    levelId: 4,
    kioskIndex: 0,
    difficulty: 'Mudah',
    prompt: 'Pada diagram alir (flowchart), simbol belah ketupat (diamond) digunakan untuk menyatakan?',
    options: ['Mulai / Selesai', 'Proses perhitungan', 'Keputusan / Percabangan kondisi', 'Masukan data'],
    correctIndex: 2,
    hint: 'Biasanya memiliki dua panah keluar: "Ya" dan "Tidak".',
    explanation:
      'Belah ketupat (Decision) mengevaluasi kondisi logika tertentu untuk menentukan cabang langkah selanjutnya.',
  },
  {
    id: 'l4-q2',
    levelId: 4,
    kioskIndex: 1,
    difficulty: 'Sedang',
    prompt: 'Perhatikan pseudocode: skor ← 10; ulangi 3 kali: skor ← skor + 5. Berapakah nilai akhir skor?',
    options: ['15', '20', '25', '30'],
    correctIndex: 2,
    hint: 'Mulai dari 10, lalu tambah 5 sebanyak tiga kali berturut-turut.',
    explanation: 'Iterasi 1: 15, Iterasi 2: 20, Iterasi 3: 25. Jadi nilai akhir variabel skor adalah 25.',
  },
  {
    id: 'l4-q3',
    levelId: 4,
    kioskIndex: 2,
    difficulty: 'Mudah',
    prompt: 'Dalam pemrograman, apa fungsi dari "variabel"?',
    options: [
      'Menghapus layar komputer secara permanen.',
      'Menyimpan data sementara yang nilainya dapat diakses atau diubah saat program berjalan.',
      'Meningkatkan kecepatan kipas CPU.',
      'Menyambungkan kabel LAN.',
    ],
    correctIndex: 1,
    hint: 'Seperti kotak berlabel untuk menyimpan angka, teks, atau nilai boolean.',
    explanation:
      'Variabel menyimpan nilai (misalnya skor, nama, atau nyawa) yang dapat digunakan ulang dan diperbarui dalam kode.',
  },
  {
    id: 'l4-q4',
    levelId: 4,
    kioskIndex: 3,
    difficulty: 'Tantangan',
    prompt:
      'Jika siswa mendapat nilai >= 75 maka tampil "Lulus", selain itu tampil "Remedial". Struktur logika yang paling tepat adalah?',
    options: ['Sequence lurus saja', 'Percabangan IF–ELSE', 'Hapus variabel', 'Loop tanpa henti'],
    correctIndex: 1,
    hint: 'Ada dua kemungkinan hasil berbeda berdasarkan sebuah syarat.',
    explanation:
      'Struktur IF–ELSE mengeksekusi blok "Lulus" ketika kondisi terpenuhi (true), dan blok "Remedial" ketika salah (false).',
  },

  // Level 5: Analisis Data & Literasi Digital
  {
    id: 'l5-q1',
    levelId: 5,
    kioskIndex: 0,
    difficulty: 'Mudah',
    prompt: 'Rumus Google Sheets yang tepat untuk menghitung rata-rata nilai pada sel C2 hingga C11 adalah?',
    options: ['=SUM(C2:C11)', '=AVERAGE(C2:C11)', '=COUNT(C2:C11)', '=MAX(C2:C11)'],
    correctIndex: 1,
    hint: 'Rata-rata dalam bahasa Inggris adalah "average".',
    explanation:
      '=AVERAGE(C2:C11) menjumlahkan seluruh angka di rentang tersebut lalu membaginya dengan jumlah sel berisi angka.',
  },
  {
    id: 'l5-q2',
    levelId: 5,
    kioskIndex: 1,
    difficulty: 'Sedang',
    prompt:
      'Kamu menerima pesan dari nomor tidak dikenal berisi tautan "Hadiah Kuota Gratis! Masukkan password akun dan kode OTP". Tindakan paling aman adalah?',
    options: [
      'Segera klik tautan dan isi password agar tidak ketinggalan.',
      'Teruskan ke grup kelas agar semua teman mencoba.',
      'Abaikan, jangan klik tautan, dan laporkan karena itu indikasi phishing.',
      'Kirim foto kartu pelajar untuk verifikasi.',
    ],
    correctIndex: 2,
    hint: 'Tidak pernah ada layanan resmi yang meminta password atau OTP lewat pesan mencurigakan.',
    explanation:
      'Phishing adalah upaya penipuan untuk mencuri kredensial atau OTP. Jangan pernah membagikan kode rahasia tersebut.',
  },
  {
    id: 'l5-q3',
    levelId: 5,
    kioskIndex: 2,
    difficulty: 'Mudah',
    prompt: 'Grafik manakah yang paling cocok untuk membandingkan total skor Informatika antar 5 kelas yang berbeda?',
    options: ['Diagram Batang (Bar Chart)', 'Peta geografis', 'Paragraf panjang', 'Kode biner acak'],
    correctIndex: 0,
    hint: 'Panjang atau tinggi setiap batang memudahkan perbandingan kategori.',
    explanation:
      'Diagram batang sangat efektif membandingkan besaran nilai antar kategori yang berdiri sendiri seperti kelas atau mata pelajaran.',
  },
  {
    id: 'l5-q4',
    levelId: 5,
    kioskIndex: 3,
    difficulty: 'Tantangan',
    prompt: 'Mengapa autentikasi dua faktor (2FA) membuat akun belajar jauh lebih aman daripada kata sandi saja?',
    options: [
      'Karena 2FA membuat tampilan profil berwarna lebih cerah.',
      'Karena selain kata sandi, pencuri tetap membutuhkan kode verifikasi tambahan dari perangkat pemilik akun.',
      'Karena 2FA menghilangkan kebutuhan jaringan internet.',
      'Karena password menjadi boleh dibagikan ke siapa saja.',
    ],
    correctIndex: 1,
    hint: 'Dua lapis perlindungan: sesuatu yang kamu tahu + sesuatu yang kamu miliki.',
    explanation:
      'Autentikasi dua faktor menambahkan lapis verifikasi kedua (seperti kode sementara di ponsel), sehingga akun tetap terlindungi meski password bocor.',
  },
];

export function getPublicQuestionsForLevel(levelId: number): QuizQuestionPublic[] {
  return QUIZ_BANK.filter((q) => q.levelId === levelId).map(
    ({ id, kioskIndex, prompt, options, difficulty, hint }) => ({
      id,
      kioskIndex,
      prompt,
      options,
      difficulty,
      hint,
    })
  );
}

export function getLevelById(levelId: number): GameLevelMeta | undefined {
  return GAME_LEVELS.find((l) => l.id === levelId);
}
