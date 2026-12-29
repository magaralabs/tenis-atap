# Tenis Atap

Game tenis 3D di atap rumah kampung. Layar komputer atau TV jadi lapangan, HP atau webcam jadi raket. Ada juga mode Tiru Pose yang dimainkan dengan seluruh badan.

## Main dengan HP

1. Buka halaman game di laptop atau TV.
2. Pindai kode QR dengan kamera HP, lalu tekan "Aktifkan sensor gerak".
3. Ayunkan HP saat cincin kuning mengecil sampai pas di cincin putih.

HP kedua yang memindai kode yang sama menjadi Pemain 2, dan layar terbagi dua.

## Main dengan webcam

Pilih "Webcam" di lobi, lalu 1 atau 2 orang. Berdiri 2–3 meter dari kamera dan ayunkan lengan.
Orang di kiri layar menjadi Pemain 1, di kanan Pemain 2. Angkat kedua tangan untuk mulai.
Servis: ayun sekali untuk melempar bola, ayun lagi untuk memukul.
Video diproses di peramban dan tidak dikirim ke mana pun. Satu orang di webcam juga bisa melawan satu orang dengan HP.

## Gerak karakter

- **Webcam:** kedua lengan karakter mengikuti bahu, siku, dan pergelangan tanganmu. Pilih tangan yang memegang raket di lobi.
- **HP:** raket karakter mengikuti kemiringan HP. Sensor HP tidak tahu letak lengan, jadi lengannya diperkirakan. Kalau raketnya miring, arahkan HP ke layar lalu ketuk "Raket miring?".
- **Servis:** lewat webcam, ayun tangan yang bebas ke atas untuk melempar bola, lalu pukul. Lewat HP, tangan kiri karakter melempar sendiri saat bola dilempar.

## Arah dan kecepatan bola

- Tangan ke kiri, bola ke kiri. Tangan ke kanan, bola ke kanan. Mendorong ke depan, bola lurus.
- Makin cepat tangan bergerak, makin kencang dan dalam bolanya.
- Menyapu terlalu keras ke samping membuat bola melebar keluar, terlalu keras ke atas membuatnya kepanjangan.
- Servis yang keluar atau kena net diulang sekali. Gagal dua kali berarti poin untuk lawan.
- Ayunan ke atas memberi topspin, atau lob kalau pelan. Ayunan ke bawah memotong bola.
- Waktu ayunan menentukan kena atau tidaknya bola dan ketepatannya.

## Tiru Pose

Pilih "Tiru Pose" di atas lobi. Mode ini hanya bisa dimainkan lewat webcam, karena sensor HP tidak tahu letak tangan dan kaki.

- Tembok dengan lubang berbentuk badan datang ke arahmu. Tiru posenya sebelum tembok sampai. Karaktermu mengikuti gerakmu seperti cermin.
- Papan di pojok menunjukkan contoh pose. Bagian badan yang sudah pas menyala hijau, dan tepi lubang ikut hijau kalau semuanya pas.
- Tembok pertama butuh 6 detik untuk sampai, lalu makin cepat sampai 1,7 detik. Penilaiannya juga makin ketat.
- Nyawanya 3. Dua orang bermain bersebelahan melewati tembok yang sama, dan yang nyawanya habis lebih dulu kalah.
- Bentuk kaki ikut dinilai kalau seluruh badan sampai mata kaki masuk gambar: rapat, melebar (mulai tembok ke-4), atau satu kaki diangkat ke samping (mulai tembok ke-9). Kalau kaki tidak terlihat, hanya tangan dan miring badan yang dinilai.
- Berdiri 2–3 meter dari kamera. Untuk dua orang, mundur lebih jauh supaya rentangan tangan tidak saling menutupi.

## Grafis

Tombol "Grafis" di kanan bawah, bisa diganti kapan saja termasuk saat main. Pilihannya tersimpan di peramban.

| Tingkat | Tampilan |
| --- | --- |
| Rendah | Gaya kartun tanpa bayangan, paling ringan |
| Sedang | Gaya kartun dengan bayangan (bawaan) |
| Tinggi | Cahaya langit, awan, pohon, gedung, dan bahan yang nyata |
| Realistis | Tinggi ditambah bulu, bayangan sudut, pendar lampu, dan latar yang kabur seperti kamera |

Kalau gambarnya berat, resolusi turun sendiri. Kalau masih berat, tombolnya bertuliskan "(berat)". Webcam memakai kartu grafis yang sama, jadi pilih tingkat lebih ringan kalau gerakan terasa terlambat.

## Papan ketik

Spasi untuk memukul lurus, panah kiri dan kanan untuk mengarahkan, panah atas untuk lob, panah bawah untuk pukulan potong.

## Isi kode

| Berkas | Isi |
| --- | --- |
| `index.html` | Tampilan layar dan HP |
| `js/app.js` | Lobi, papan skor, penghubung HP dan permainan |
| `js/phone.js` | HP sebagai raket, pendeteksi ayunan |
| `js/cam.js` | Webcam sebagai raket, pelacak lengan satu atau dua orang |
| `js/net.js` | Sambungan HP ke layar (WebRTC lewat PeerJS) |
| `js/sim.js` | Fisika bola, waktu ayunan, lawan komputer, skor |
| `js/pose.js` | Mode Tiru Pose: daftar pose, penilaian, bentuk lubang, aturan |
| `js/wall.js` | Gambar mode Tiru Pose: tembok, karakter yang meniru, kamera |
| `js/scene.js` | Gambar 3D (three.js) |
| `js/look.js` | Tingkat grafis: cahaya, langit, corak bahan, bulu, efek kamera |
| `js/sound.js` | Suara dan musik yang disintesis |
| `js/faces.js` | Karakter dan tingkat lawan |

`vendor/mediapipe` berisi MediaPipe Tasks Vision 1.5.0 dan model Pose Landmarker Lite dari Google (lisensi Apache 2.0, lihat `LICENSE` dan `NOTICE` di folder itu). Baru diunduh saat webcam dinyalakan.

Tidak perlu proses build. Setelah mengubah isi `js/`, jalankan `./versi.sh` supaya peramban pemain mengambil skrip yang baru. Sensor gerak HP dan webcam hanya jalan lewat HTTPS.
