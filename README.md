# Tenis Atap

Game tenis 3D di atap rumah kampung. Layar komputer atau TV jadi lapangan, HP jadi raket.

## Cara main

1. Buka halaman game di laptop atau TV.
2. Pindai kode QR dengan kamera HP, lalu tekan "Aktifkan sensor gerak".
3. Ayunkan HP saat cincin kuning mengecil sampai pas di cincin putih.

HP kedua yang memindai kode yang sama menjadi Pemain 2, dan layar terbagi dua.
Tanpa HP: spasi untuk memukul, panah atas untuk lob, panah bawah untuk pukulan potong.

## Isi kode

| Berkas | Isi |
| --- | --- |
| `index.html` | Tampilan layar dan HP |
| `js/app.js` | Lobi, papan skor, penghubung HP dan permainan |
| `js/phone.js` | HP sebagai raket, pendeteksi ayunan |
| `js/net.js` | Sambungan HP ke layar (WebRTC lewat PeerJS) |
| `js/sim.js` | Fisika bola, waktu ayunan, lawan komputer, skor |
| `js/scene.js` | Gambar 3D (three.js) |
| `js/sound.js` | Suara dan musik yang disintesis |
| `js/faces.js` | Karakter dan tingkat lawan |

Tidak perlu proses build. Sensor gerak HP hanya jalan lewat HTTPS.
