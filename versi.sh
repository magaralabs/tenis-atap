#!/bin/sh
# Jalankan sebelum commit setiap kali isi js/ berubah: memberi versi pada alamat skrip di index.html,
# supaya peramban tidak mencampur halaman baru dengan skrip lama dari simpanannya.
cd "$(dirname "$0")" && v=$(cat js/*.js | sha256sum | cut -c1-8) && sed -i -E "s#(src=\"js/[a-z]+\.js)(\?v=[0-9a-z]+)?\"#\1?v=$v\"#" index.html && echo "versi $v"
