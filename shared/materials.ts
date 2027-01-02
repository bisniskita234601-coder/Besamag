import { StudyModule } from './types';

export const STUDENT_KELAS_OPTIONS = [
  'VII A',
  'VII B',
  'VII C',
  'VII D',
  'VII E',
  'VII F',
  'VII G',
  'VII H',
  'VII I',
  'VII J',
  'VII K',
] as const;

export const INFORMATIKA_MODULES: StudyModule[] = [
  {
    id: 'bk',
    code: 'BK',
    title: 'Berpikir Komputasional',
    subtitle: 'Dekomposisi, Pola, Abstraksi, Algoritma & Biner',
    gradeTag: 'Kelas VII–VIII',
    estimatedMinutes: 15,
    accentHex: '#0284C7',
    summary:
      'Cara berpikir runtut, logis, dan efisien untuk memecahkan persoalan sehari-hari maupun persoalan komputasi tanpa harus selalu menggunakan komputer.',
    sections: [
      {
        title: '1. Empat Pilar Utama Berpikir Komputasional',
        paragraphs: [
          'Berpikir komputasional (Computational Thinking) bukan berarti berpikir seperti mesin, melainkan cara menyusun solusi yang jelas, terstruktur, dan bisa dijalankan baik oleh manusia maupun komputer. Kemampuan ini menjadi pondasi seluruh materi Informatika di MTsN 1 Pasuruan.',
          'Saat menghadapi masalah besar seperti merancang jadwal piket kelas, mengatur lomba madrasah, atau membuat program sederhana, kita memakai empat langkah inti secara berurutan.',
        ],
        keyPoints: [
          'Dekomposisi: memecah masalah besar menjadi bagian-bagian kecil agar mudah dikerjakan.',
          'Pengenalan Pola: mencari kesamaan, keteraturan, atau tren dari masalah yang pernah diselesaikan.',
          'Abstraksi: menyaring informasi yang tidak penting dan berfokus pada inti masalah.',
          'Algoritma: menuliskan langkah penyelesaian secara urut, jelas, dan tidak membingungkan.',
        ],
        example:
          'Menyiapkan kegiatan upacara bendera di MTsN 1 Pasuruan: pecah tugas (dekomposisi) menjadi petugas pengibar, paduan suara, protokol, dan sound system; pakai susunan acara yang sama setiap Senin (pola); abaikan detail yang tidak perlu seperti warna pulpen protokol (abstraksi); lalu susun urutan acara dari pembukaan sampai doa (algoritma).',
      },
      {
        title: '2. Representasi Data & Bilangan Biner',
        paragraphs: [
          'Komputer tidak memahami huruf atau gambar secara langsung seperti manusia. Di dalam chip elektronik, semua data diwakili oleh dua kondisi listrik: mati (0) dan menyala (1). Sistem angka berbasis dua ini disebut bilangan biner.',
          'Setiap digit biner disebut bit. Delapan bit yang digabung membentuk 1 byte yang dapat menyimpan 256 kombinasi nilai — cukup untuk mewakili huruf kapital, huruf kecil, angka, dan tanda baca pada standar ASCII.',
        ],
        keyPoints: [
          'Nilai tempat bilangan biner dari kanan ke kiri adalah kelipatan dua: 1, 2, 4, 8, 16, 32, 64, 128.',
          'Konversi biner ke desimal dilakukan dengan menjumlahkan nilai tempat yang bernilai 1.',
          'Konversi desimal ke biner dilakukan dengan membagi angka desimal dengan 2 secara berulang dan mencatat sisanya dari bawah ke atas.',
          'Contoh: biner 1011 = (1×8) + (0×4) + (1×2) + (1×1) = 11 desimal.',
        ],
        example:
          'Angka 13 desimal dibagi 2: 13÷2=6 sisa 1; 6÷2=3 sisa 0; 3÷2=1 sisa 1; 1÷2=0 sisa 1. Baca sisa dari bawah: 1101.',
      },
      {
        title: '3. Struktur Data Dasar: Antrean (Queue) & Tumpukan (Stack)',
        paragraphs: [
          'Agar komputer dan manusia dapat mengolah banyak data dengan rapi, digunakan struktur data. Dua struktur paling terkenal dan sangat dekat dengan kehidupan madrasah adalah Queue (Antrean) dan Stack (Tumpukan).',
        ],
        keyPoints: [
          'Queue (Antrean) memakai prinsip FIFO (First In, First Out): yang datang lebih dulu dilayani lebih dulu.',
          'Stack (Tumpukan) memakai prinsip LIFO (Last In, First Out): yang diletakkan paling akhir diambil paling dulu.',
          'Graf & Pohon (Tree) digunakan untuk memodelkan peta rute, silsilah keluarga, dan struktur folder.',
        ],
        example:
          'Antrean siswa membeli makanan di kantin adalah Queue (FIFO), sedangkan tumpukan buku tulis di meja guru adalah Stack (LIFO).',
      },
    ],
    glossary: [
      { term: 'Bit', definition: 'Satuan data terkecil dalam komputer yang bernilai 0 atau 1.' },
      { term: 'Byte', definition: 'Kumpulan 8 bit yang mewakili satu karakter data.' },
      { term: 'FIFO', definition: 'First In, First Out — elemen pertama masuk menjadi elemen pertama keluar.' },
      { term: 'LIFO', definition: 'Last In, First Out — elemen terakhir masuk menjadi elemen pertama keluar.' },
    ],
    madrasahTip:
      'Latih berpikir komputasional saat menghafal atau merapikan tugas: pecah satu bab besar menjadi subbab kecil supaya belajar lebih ringan dan teratur.',
  },
  {
    id: 'tik',
    code: 'TIK',
    title: 'Teknologi Informasi & Komunikasi',
    subtitle: 'File, Folder, Aplikasi Perkantoran & Komunikasi Digital',
    gradeTag: 'Kelas VII',
    estimatedMinutes: 14,
    accentHex: '#0EA5E9',
    summary:
      'Keterampilan praktis menggunakan komputer, mengelola file dan folder dengan rapi, mencari informasi secara tepat, serta membuat dokumen dan presentasi berkualitas.',
    sections: [
      {
        title: '1. Antarmuka Pengguna, File & Manajemen Folder',
        paragraphs: [
          'Saat menggunakan ponsel atau komputer, kita berinteraksi melalui antarmuka grafis atau GUI (Graphical User Interface) yang berisi ikon, jendela, menu, dan tombol. Di balik itu, seluruh tugas kita disimpan sebagai file di dalam folder.',
          'Pengelolaan folder yang rapi membuat siswa mudah menemukan tugas sekolah, tidak salah mengunggah file, dan terhindar dari kehilangan dokumen penting.',
        ],
        keyPoints: [
          'Gunakan nama file yang jelas, misalnya: Tugas_Informatika_VIIA_Rafi.docx (hindari "baru1" atau "dokumen").',
          'Kelompokkan file ke dalam folder per mata pelajaran dan per semester.',
          'Kenali ekstensi file umum: .docx/.pdf (dokumen), .xlsx (spreadsheet), .pptx (presentasi), .jpg/.png (gambar), .mp4 (video).',
          'Selalu lakukan cadangan (backup) tugas penting ke Google Drive agar aman meski perangkat bermasalah.',
        ],
        example:
          'Buat struktur folder: MTsN1 > Kelas_VII > Informatika > Semester_Genap agar semua tugas rapi saat dicari guru.',
      },
      {
        title: '2. Pencarian Informasi Efektif & Kredibel',
        paragraphs: [
          'Mesin pencari seperti Google menampilkan jutaan hasil dalam hitungan detik. Siswa perlu menggunakan kata kunci yang spesifik dan operator pencarian agar memperoleh sumber ilmiah dan terpercaya.',
        ],
        keyPoints: [
          'Gunakan tanda kutip "..." untuk mencari frasa persis, misalnya: "sistem komputer MTs".',
          'Gunakan filetype:pdf untuk langsung mencari buku atau modul dalam format PDF.',
          'Gunakan tanda minus (-) untuk mengecualikan kata yang tidak diinginkan.',
          'Periksa sumber informasi: prioritaskan situs resmi (.go.id, .ac.id, .sch.id) dan bandingkan minimal dua sumber.',
        ],
      },
      {
        title: '3. Dokumen, Presentasi & Etika Surel (Email)',
        paragraphs: [
          'Aplikasi perkantoran modern seperti Google Docs/Word dan Google Slides/PowerPoint membantu siswa menyusun laporan praktikum dan materi presentasi. Selain itu, surel (email) menjadi sarana komunikasi resmi dengan guru dan instansi.',
        ],
        keyPoints: [
          'Pada dokumen: gunakan Heading untuk judul bab, ukuran huruf konsisten (11–12 pt), dan spasi 1,15–1,5 agar nyaman dibaca.',
          'Pada presentasi: satu slide cukup berisi satu gagasan utama, teks ringkas (maksimal 5–6 poin), dan kontras warna yang jelas.',
          'Saat mengirim email ke guru: isi Subjek jelas, mulai dengan salam santun, sebutkan nama & kelas, lalu ucapkan terima kasih.',
        ],
        example:
          'Subjek email: Pengumpulan Tugas Analisis Data – Aisyah VIII B. Isi diawali "Assalamu\'alaikum Bapak/Ibu Guru..."',
      },
    ],
    glossary: [
      { term: 'GUI', definition: 'Graphical User Interface, tampilan komputer berbasis ikon, tombol, dan jendela.' },
      { term: 'Ekstensi File', definition: 'Akhiran nama file (seperti .pdf atau .jpg) yang menandakan jenis filenya.' },
      { term: 'Cloud Storage', definition: 'Layanan penyimpanan online seperti Google Drive yang bisa diakses dari berbagai perangkat.' },
      { term: 'Surel', definition: 'Surat elektronik (email) untuk mengirim pesan dan lampiran file melalui internet.' },
    ],
    madrasahTip:
      'Gunakan huruf kapital yang sopan dan bahasa Indonesia yang baik saat mengirim pesan atau tugas digital kepada Bapak/Ibu Guru.',
  },
  {
    id: 'sk',
    code: 'SK',
    title: 'Sistem Komputer',
    subtitle: 'Hardware, Software, Brainware, CPU & Satuan Memori',
    gradeTag: 'Kelas VII–VIII',
    estimatedMinutes: 16,
    accentHex: '#D97706',
    summary:
      'Memahami komponen fisik dan nonfisik komputer, cara kerja CPU dan memori, peran sistem operasi, serta konversi satuan kapasitas penyimpanan data.',
    sections: [
      {
        title: '1. Tiga Pilar Sistem Komputer',
        paragraphs: [
          'Sebuah komputer tidak dapat berfungsi bila salah satu komponen utamanya hilang. Ketiga komponen itu harus saling berinteraksi untuk menerima masukan (input), memproses data (process), menampilkan hasil (output), dan menyimpan informasi (storage).',
        ],
        keyPoints: [
          'Hardware (Perangkat Keras): komponen fisik yang dapat dilihat dan disentuh (keyboard, CPU, RAM, SSD, monitor).',
          'Software (Perangkat Lunak): instruksi atau program digital yang mengatur hardware (Android, Windows, Linux, browser).',
          'Brainware (Pengguna): manusia yang merancang, mengoperasikan, dan memanfaatkan komputer secara bijak.',
        ],
      },
      {
        title: '2. Alur Input → Process → Output → Storage',
        paragraphs: [
          'Setiap aktivitas digital mengikuti siklus IPO (Input–Process–Output) yang dibantu penyimpanan (Storage). Memahami alur ini memudahkan kita mendeteksi bagian mana yang bermasalah saat perangkat melambat atau rusak.',
        ],
        keyPoints: [
          'Perangkat Input: keyboard, mouse, mikrofon, kamera, layar sentuh, scanner.',
          'Perangkat Pemrosesan: CPU/Prosesor (otak komputer yang terdiri dari ALU untuk hitung/logika dan CU untuk mengatur alur) serta GPU untuk grafis.',
          'Perangkat Output: monitor, speaker, proyektor, printer.',
          'Perangkat Penyimpanan: SSD, HDD, flashdisk, kartu microSD.',
        ],
        example:
          'Saat mengetik kuis BESAMAG: jari menekan layar sentuh (Input) → prosesor ponsel menghitung jawaban (Process) → nilai muncul di layar (Output) → skor disimpan ke database (Storage).',
      },
      {
        title: '3. Perbedaan RAM, ROM & Penyimpanan Permanen',
        paragraphs: [
          'Banyak siswa mengira RAM dan ruang penyimpanan (Storage/SSD) itu sama. Padahal keduanya punya fungsi berbeda dan keduanya memengaruhi kenyamanan penggunaan perangkat.',
        ],
        keyPoints: [
          'RAM (Random Access Memory): memori kerja sementara yang sangat cepat; isinya hilang saat perangkat dimatikan (volatile). Makin besar RAM, makin banyak aplikasi berjalan mulus bersamaan.',
          'ROM (Read-Only Memory): memori permanen berisi perintah dasar untuk menyalakan perangkat (BIOS/booting).',
          'SSD / HDD: ruang penyimpanan permanen (non-volatile) untuk foto, video, tugas, dan aplikasi. SSD jauh lebih cepat dari HDD karena tidak memakai piringan berputar.',
          'Satuan kapasitas: 1 Byte = 8 bit; 1 KB ≈ 1.024 Byte; 1 MB ≈ 1.024 KB; 1 GB ≈ 1.024 MB; 1 TB ≈ 1.024 GB.',
        ],
      },
      {
        title: '4. Peran Sistem Operasi (Operating System)',
        paragraphs: [
          'Sistem operasi seperti Android, iOS, Windows, macOS, dan Linux adalah perangkat lunak utama yang menjembatani pengguna dengan perangkat keras. Tanpa sistem operasi, aplikasi permainan atau pengolah kata tidak dapat berjalan.',
        ],
        keyPoints: [
          'Mengelola pembagian memori (RAM) dan kerja prosesor untuk banyak aplikasi.',
          'Mengatur penyimpanan file dalam folder dan hak akses pengguna.',
          'Menyediakan antarmuka agar manusia mudah memberi perintah.',
        ],
      },
    ],
    glossary: [
      { term: 'CPU', definition: 'Central Processing Unit, pusat pemrosesan logika dan perhitungan pada komputer.' },
      { term: 'ALU', definition: 'Arithmetic Logic Unit, bagian CPU yang melakukan operasi hitung dan perbandingan.' },
      { term: 'Volatile', definition: 'Sifat memori yang datanya hilang ketika aliran listrik dimatikan (contoh: RAM).' },
      { term: 'OS', definition: 'Operating System / Sistem Operasi yang mengatur seluruh kerja perangkat keras dan aplikasi.' },
    ],
    madrasahTip:
      'Jaga kinerja HP belajar: rutin hapus file sampah/duplikat agar ruang penyimpanan tidak penuh dan RAM tetap lega saat membuka aplikasi edukasi.',
  },
  {
    id: 'jki',
    code: 'JKI',
    title: 'Jaringan Komputer & Internet',
    subtitle: 'LAN/WAN, Topologi, IP Address, DNS & Keamanan Koneksi',
    gradeTag: 'Kelas VII–IX',
    estimatedMinutes: 15,
    accentHex: '#059669',
    summary:
      'Memahami bagaimana komputer dan ponsel saling terhubung untuk berbagi informasi melalui kabel, Wi-Fi, jaringan seluler, dan internet secara aman.',
    sections: [
      {
        title: '1. Jenis Jaringan Berdasarkan Cakupan Area',
        paragraphs: [
          'Jaringan komputer adalah dua atau lebih perangkat yang saling terhubung untuk bertukar data dan berbagi sumber daya (seperti printer atau akses internet).',
        ],
        keyPoints: [
          'PAN (Personal Area Network): jangkauan sangat dekat (beberapa meter), misalnya Bluetooth antara HP dan headset.',
          'LAN (Local Area Network): mencakup satu gedung atau laboratorium komputer sekolah menggunakan kabel LAN (UTP) atau Wi-Fi.',
          'MAN (Metropolitan Area Network): menghubungkan beberapa gedung dalam satu kota, misalnya jaringan antar-madrasah di Pasuruan.',
          'WAN (Wide Area Network): mencakup wilayah antar-kota hingga antar-negara; contoh terbesarnya adalah Internet.',
        ],
      },
      {
        title: '2. Perangkat Jaringan & Topologi Umum',
        paragraphs: [
          'Di laboratorium komputer MTsN 1 Pasuruan, komputer-komputer tersambung membentuk pola tertentu yang disebut topologi jaringan menggunakan perangkat khusus.',
        ],
        keyPoints: [
          'Router: menghubungkan jaringan lokal (LAN) ke jaringan lain/internet dan menentukan jalur pengiriman data.',
          'Switch: menghubungkan banyak komputer dalam satu jaringan LAN secara cepat.',
          'Access Point: memancarkan sinyal Wi-Fi agar HP dan laptop bisa terhubung tanpa kabel.',
          'Topologi Star (Bintang): semua komputer terhubung ke satu switch pusat — paling umum karena jika satu kabel putus, komputer lain tetap aktif.',
          'Topologi Bus & Ring: pola kabel jalur tunggal atau melingkar; jarang dipakai di sekolah modern karena mudah terganggu.',
        ],
      },
      {
        title: '3. Cara Kerja IP Address, DNS & HTTPS',
        paragraphs: [
          'Setiap perangkat di internet membutuhkan alamat unik supaya kiriman data tidak salah tujuan. Itulah peran IP Address dan DNS.',
        ],
        keyPoints: [
          'IP Address adalah alamat angka unik perangkat di jaringan (contoh IPv4: 192.168.1.10).',
          'DNS (Domain Name System) menerjemahkan nama situs yang mudah diingat manusia (seperti google.com) menjadi alamat IP.',
          'HTTP vs HTTPS: HTTPS memiliki ikon gembok karena data yang dikirim dienkripsi (diacak) sehingga lebih aman dari penyadapan.',
          'Tethering / Hotspot memungkinkan HP membagikan koneksi data seluler ke laptop atau teman sekelompok saat belajar.',
        ],
      },
    ],
    glossary: [
      { term: 'IP Address', definition: 'Identitas alamat numerik unik setiap perangkat dalam jaringan.' },
      { term: 'DNS', definition: 'Buku telepon internet yang mengubah nama domain menjadi alamat IP.' },
      { term: 'HTTPS', definition: 'Protokol web aman dengan enkripsi data antara browser dan server.' },
      { term: 'Bandwidth', definition: 'Kapasitas maksimum data yang dapat melewati koneksi jaringan dalam satu detik.' },
    ],
    madrasahTip:
      'Hindari memasukkan kata sandi akun belajar atau data pribadi saat terhubung ke jaringan Wi-Fi umum tanpa kata sandi.',
  },
  {
    id: 'ad',
    code: 'AD',
    title: 'Analisis Data',
    subtitle: 'Spreadsheet, Rumus Dasar, Filter, Grafik & Validitas Data',
    gradeTag: 'Kelas VII–VIII',
    estimatedMinutes: 15,
    accentHex: '#10B981',
    summary:
      'Mengolah data mentah menjadi informasi yang bermakna menggunakan spreadsheet (Google Sheets / Excel), rumus otomatis, dan visualisasi grafik.',
    sections: [
      {
        title: '1. Mengenal Struktur Spreadsheet',
        paragraphs: [
          'Spreadsheet seperti Google Sheets dan Microsoft Excel menyimpan data dalam tabel berisi baris dan kolom. Alat ini dipakai guru untuk merekap nilai, bendahara kelas untuk kas, hingga ilmuwan untuk menganalisis hasil penelitian.',
        ],
        keyPoints: [
          'Kolom diberi label huruf (A, B, C, ...), baris diberi label angka (1, 2, 3, ...).',
          'Sel (Cell) adalah pertemuan kolom dan baris, misalnya sel B3.',
          'Rentang (Range) adalah kumpulan beberapa sel berdekatan, misalnya C2:C30.',
          'Setiap rumus di spreadsheet wajib diawali tanda sama dengan (=).',
        ],
      },
      {
        title: '2. Fungsi & Rumus Wajib Informatika MTs',
        paragraphs: [
          'Dengan fungsi otomatis, kita tidak perlu menghitung ratusan data menggunakan kalkulator manual. Hasil pun langsung berubah otomatis jika ada nilai yang diperbarui.',
        ],
        keyPoints: [
          '=SUM(A1:A10) → menjumlahkan seluruh angka pada rentang.',
          '=AVERAGE(A1:A10) → menghitung nilai rata-rata.',
          '=MAX(A1:A10) → mencari nilai tertinggi.',
          '=MIN(A1:A10) → mencari nilai terendah.',
          '=COUNT(A1:A10) → menghitung jumlah sel yang berisi angka.',
          '=IF(B2>=75, "Tuntas", "Remedial") → menampilkan keputusan berdasarkan syarat tertentu.',
        ],
        example:
          'Untuk merekap uang kas kelas VIII A selama 1 bulan, gunakan =SUM(C2:C31) untuk total pemasukan dan =AVERAGE(C2:C31) untuk rata-rata setoran.',
      },
      {
        title: '3. Memilih Grafik yang Tepat & Privasi Data',
        paragraphs: [
          'Data angka yang panjang sering sulit dibaca langsung. Visualisasi grafik membuat pola perbandingan atau kenaikan terlihat dalam sekejap.',
        ],
        keyPoints: [
          'Diagram Batang (Bar/Column Chart): terbaik untuk membandingkan kategori, misalnya rata-rata skor kelas VII A, VII B, dan VII C.',
          'Diagram Garis (Line Chart): terbaik untuk menunjukkan tren perubahan dari waktu ke waktu.',
          'Diagram Lingkaran (Pie Chart): terbaik untuk menunjukkan proporsi/persentase bagian terhadap keseluruhan (total 100%).',
          'Jaga privasi: jangan memublikasikan spreadsheet yang memuat nomor HP, alamat rumah, NIK, atau kata sandi siswa.',
        ],
      },
    ],
    glossary: [
      { term: 'Sel (Cell)', definition: 'Kotak tunggal pertemuan antara satu kolom dan satu baris di spreadsheet.' },
      { term: 'Range', definition: 'Sekumpulan sel berurutan yang ditulis dengan tanda titik dua, misalnya B2:B20.' },
      { term: 'Filter', definition: 'Fitur untuk menyaring dan menampilkan baris data sesuai kriteria tertentu.' },
      { term: 'Visualisasi Data', definition: 'Penyajian data dalam bentuk grafik atau diagram agar mudah dipahami.' },
    ],
    madrasahTip:
      'Coba buat tabel jadwal belajar mingguan atau catatan uang saku di Google Sheets agar terbiasa memakai rumus =SUM dan =AVERAGE.',
  },
  {
    id: 'ap',
    code: 'AP',
    title: 'Algoritma & Pemrograman',
    subtitle: 'Flowchart, Pseudocode, Variabel, Percabangan & Perulangan',
    gradeTag: 'Kelas VII–IX',
    estimatedMinutes: 18,
    accentHex: '#4F46E5',
    summary:
      'Dasar-dasar merancang logika program menggunakan diagram alir (flowchart), kode semu (pseudocode), serta struktur kendali pemrograman.',
    sections: [
      {
        title: '1. Tiga Cara Menuliskan Algoritma',
        paragraphs: [
          'Sebelum menulis kode dalam bahasa pemrograman seperti Scratch, Blockly, JavaScript, atau Python, programmer merancang algoritma agar alur logika bebas dari kesalahan.',
        ],
        keyPoints: [
          'Bahasa Natural: langkah-langkah dengan kalimat sehari-hari yang jelas.',
          'Pseudocode: tulisan menyerupai kode program namun mudah dibaca manusia (misal: INPUT nilai, JIKA nilai >= 75 MAKA tampil "Lulus").',
          'Flowchart (Diagram Alir): gambar alur memakai simbol standar yang dihubungkan panah.',
        ],
      },
      {
        title: '2. Simbol Penting Flowchart',
        paragraphs: [
          'Setiap bentuk pada flowchart memiliki arti tertentu sehingga dapat dipahami oleh semua programmer di seluruh dunia.',
        ],
        keyPoints: [
          'Oval (Terminator): menandai titik Mulai (Start) dan Selesai (End).',
          'Jajar Genjang: menandai Input (masukan) dan Output (keluaran).',
          'Persegi Panjang: menandai Proses (perhitungan atau perintah).',
          'Belah Ketupat (Decision): menandai Percabangan/Keputusan (jawaban Ya atau Tidak).',
          'Panah (Flowline): menunjukkan arah urutan langkah berikutnya.',
        ],
      },
      {
        title: '3. Variabel, Tipe Data, Percabangan & Perulangan',
        paragraphs: [
          'Hampir semua aplikasi modern — termasuk game 3D BESAMAG — dibangun dari kombinasi empat konsep dasar ini.',
        ],
        keyPoints: [
          'Variabel: wadah berlabel untuk menyimpan nilai yang bisa berubah, misalnya skor = 100.',
          'Tipe Data umum: Integer (bilangan bulat), Float (desimal), String (teks), Boolean (Benar/Salah atau true/false).',
          'Percabangan (IF–ELSE): menjalankan perintah berbeda bergantung pada terpenuhinya suatu kondisi.',
          'Perulangan (Loop — FOR / WHILE): mengulang blok instruksi secara otomatis tanpa mengetiknya berkali-kali.',
        ],
        example:
          'Contoh logika kuis: JIKA jawabanSiswa == kunciJawaban MAKA skor = skor + 100, SELAIN ITU tampilkan "Coba lagi!".',
      },
      {
        title: '4. Mengenal Bug & Debugging',
        paragraphs: [
          'Kesalahan dalam program disebut bug. Proses mencari, memahami, dan memperbaiki kesalahan tersebut disebut debugging. Programmer hebat tidak takut salah, melainkan teliti menguji programnya.',
        ],
        keyPoints: [
          'Syntax Error: kesalahan penulisan aturan bahasa (misalnya lupa tanda kurung atau kutip).',
          'Logic Error: program berjalan tanpa pesan gagal, tetapi hasilnya keliru (misal rumus rata-rata lupa dibagi jumlah data).',
          'Selalu uji program dengan berbagai contoh masukan, termasuk angka 0 atau teks kosong.',
        ],
      },
    ],
    glossary: [
      { term: 'Flowchart', definition: 'Diagram alir berbasis simbol grafis untuk memvisualisasikan algoritma.' },
      { term: 'Variabel', definition: 'Tempat menyimpan data sementara di memori program dengan nama tertentu.' },
      { term: 'Looping', definition: 'Struktur perulangan untuk mengeksekusi kode berkali-kali secara efisien.' },
      { term: 'Debugging', definition: 'Proses melacak dan memperbaiki kesalahan (bug) dalam program.' },
    ],
    madrasahTip:
      'Latih logika pemrograman secara gratis melalui Scratch (scratch.mit.edu) atau Blockly Games langsung dari browser HP/laptop.',
  },
  {
    id: 'dsi',
    code: 'DSI',
    title: 'Dampak Sosial Informatika',
    subtitle: 'Akhlak Digital, Jejak Digital, Anti-Hoaks, Cyberbullying & 2FA',
    gradeTag: 'Kelas VII–IX',
    estimatedMinutes: 14,
    accentHex: '#DC2626',
    summary:
      'Menjadi warga digital MTsN 1 Pasuruan yang cerdas, beretika, berakhlak mulia, aman dari penipuan siber, dan bijak mengelola jejak digital.',
    sections: [
      {
        title: '1. Jejak Digital & Akhlak Bermedia Sosial',
        paragraphs: [
          'Setiap komentar, foto, video, dan unggahan di internet meninggalkan jejak digital yang dapat bertahan bertahun-tahun dan sulit dihapus sepenuhnya. Sebagai siswa madrasah, etika di dunia maya harus sama baiknya dengan akhlak di dunia nyata.',
        ],
        keyPoints: [
          'Terapkan prinsip Saring Sebelum Sharing: cek apakah pesan benar, bermanfaat, dan tidak menyakiti orang lain.',
          'Hindari membagikan foto atau masalah pribadi secara berlebihan (oversharing).',
          'Gunakan kata-kata santun di kolom komentar dan grup WhatsApp kelas.',
          'Hormati perbedaan pendapat dan jangan ikut menyebarkan ujaran kebencian.',
        ],
      },
      {
        title: '2. Mengenali Hoaks, Phishing & Cyberbullying',
        paragraphs: [
          'Ancaman di dunia digital tidak selalu berupa virus komputer, melainkan juga manipulasi informasi dan perundungan daring.',
        ],
        keyPoints: [
          'Hoaks (Berita Bohong): biasanya memakai judul provokatif, meminta segera disebarkan, dan tidak mencantumkan sumber resmi.',
          'Phishing (Penipuan Kredensial): pesan palsu berkedok hadiah/undian yang meminta password, PIN, atau kode OTP.',
          'Cyberbullying (Perundungan Siber): mengejek, mengancam, atau mempermalukan seseorang lewat pesan/media sosial. Jika mengalami atau melihatnya, simpan bukti tangkapan layar dan laporkan ke guru BK atau orang tua.',
        ],
      },
      {
        title: '3. Keamanan Akun: Password Kuat & 2FA',
        paragraphs: [
          'Akun belajar dan media sosial adalah kunci identitas digital kita. Melindunginya sangat mudah jika dibiasakan sejak dini.',
        ],
        keyPoints: [
          'Buat password minimal 8–12 karakter gabungan huruf besar, huruf kecil, angka, dan simbol; jangan pakai tanggal lahir atau "123456".',
          'Aktifkan Autentikasi Dua Faktor (2FA) sehingga akun tetap aman meski password diketahui orang lain.',
          'Jangan pernah memberikan kode OTP kepada siapa pun, termasuk yang mengaku pihak sekolah atau bank.',
          'Hormati Hak Cipta: selalu cantumkan sumber saat mengutip gambar, artikel, atau video orang lain.',
        ],
      },
    ],
    glossary: [
      { term: 'Jejak Digital', definition: 'Rekam jejak seluruh aktivitas seseorang selama menggunakan internet.' },
      { term: 'Phishing', definition: 'Penipuan digital untuk mencuri password, OTP, atau data pribadi korban.' },
      { term: '2FA', definition: 'Autentikasi dua faktor: lapis keamanan tambahan selain kata sandi.' },
      { term: 'Hak Cipta', definition: 'Hak eksklusif pencipta atas karya asli yang dilindungi hukum.' },
    ],
    madrasahTip:
      'Jadikan media sosial sebagai sarana menebar ilmu dan kebaikan — satu komentar santun dapat mencerminkan nama baik dirimu dan MTsN 1 Pasuruan.',
  },
  {
    id: 'plb',
    code: 'PLB',
    title: 'Praktik Lintas Bidang',
    subtitle: 'Kolaborasi Tim, Dokumentasi & Proyek Teknologi Madrasah',
    gradeTag: 'Kelas VIII–IX',
    estimatedMinutes: 14,
    accentHex: '#7C3AED',
    summary:
      'Menggabungkan seluruh konsep Informatika untuk bekerja sama dalam tim, merancang solusi nyata bagi lingkungan sekolah, dan mempresentasikan karya secara profesional.',
    sections: [
      {
        title: '1. Kerja Sama Tim yang Efektif',
        paragraphs: [
          'Karya teknologi besar hampir selalu dibuat secara berkelompok. Dalam proyek Informatika, pembagian peran yang adil membantu tim menyelesaikan proyek tepat waktu dengan hasil maksimal.',
        ],
        keyPoints: [
          'Ketua Tim / Koordinator: menjaga jadwal, memimpin diskusi, dan memantau progres.',
          'Analis / Pengumpul Data: melakukan observasi masalah dan mencari referensi valid.',
          'Desainer / Pembuat Konten: menyusun tampilan slide, poster, atau antarmuka aplikasi.',
          'Programmer / Operator Teknis: membangun simulasi, rumus spreadsheet, atau prototipe karya.',
          'Dokumentator & Presenter: mencatat proses kerja serta menjelaskan hasil di depan kelas.',
        ],
      },
      {
        title: '2. Tahapan Merancang Proyek Informatika Madrasah',
        paragraphs: [
          'Ikuti alur terstruktur agar proyek tidak kebingungan di tengah jalan dan hasilnya benar-benar bermanfaat.',
        ],
        keyPoints: [
          'Identifikasi Masalah: temukan persoalan nyata di kelas atau lingkungan MTsN 1 Pasuruan (contoh: pencatatan literasi, piket kebersihan, jadwal kajian, atau bank soal).',
          'Perancangan Solusi: buat sketsa, flowchart, atau rencana tabel sebelum mengeksekusi.',
          'Pengembangan & Uji Coba: buat karya lalu uji bersama teman untuk mencari kekurangan.',
          'Evaluasi & Dokumentasi: catat kendala yang ditemui, perbaiki, lalu susun laporan ringkas.',
          'Presentasi & Refleksi: sampaikan hasil karya dengan percaya diri dan terima masukan dengan lapang dada.',
        ],
      },
    ],
    glossary: [
      { term: 'Prototipe', definition: 'Model awal sederhana dari suatu produk atau solusi untuk diuji coba.' },
      { term: 'Kolaborasi', definition: 'Bekerja sama saling melengkapi antaranggota tim demi mencapai tujuan bersama.' },
      { term: 'Dokumentasi', definition: 'Catatan lengkap proses perancangan, pengujian, dan penggunaan sebuah karya.' },
      { term: 'Refleksi', definition: 'Evaluasi diri dan tim mengenai hal yang sudah baik dan perlu diperbaiki.' },
    ],
    madrasahTip:
      'Ide proyek sederhana yang selesai rapi dan bermanfaat jauh lebih bernilai daripada ide besar yang tidak sempat diselesaikan.',
  },
];

export function getModuleById(id: string): StudyModule | undefined {
  return INFORMATIKA_MODULES.find((m) => m.id === id);
}
