# Kebun Huruf SETAPAK

Kebun Huruf adalah perjalanan pengenalan A–Z untuk anak usia 4–6 tahun. Fitur
ini melengkapi 48 misi SETAPAK dengan 26 paket huruf dan 8 tahap belajar per
huruf, sehingga tersedia 208 aktivitas mikro tambahan.

## Delapan tahap setiap huruf

1. **Kenalan:** huruf besar-kecil, nama huruf, bunyi, cerita mini, dan tiga
   contoh kata.
2. **Cari huruf:** membedakan huruf target dari tiga bentuk pengganggu.
3. **Dengar bunyi:** mendengarkan bunyi awal melalui tiga kata Indonesia.
4. **Rekam suara:** menirukan bunyi dan kata, kemudian memutar rekaman sendiri.
5. **Bentuk huruf:** memahami urutan bagian atau goresan huruf.
6. **Tracing:** menelusuri huruf besar dan kecil dengan jari atau pena digital.
7. **Ingat lagi:** mengenali huruf tanpa melihat contoh besar.
8. **Dunia nyata:** mencari, membentuk, atau menulis huruf tanpa layar.

## Isi setiap paket

Setiap huruf menyimpan:

- nama huruf dan bunyi yang dibedakan dengan jelas;
- huruf besar dan kecil;
- tema dan maskot;
- cerita mini;
- tiga contoh kata;
- tiga huruf pengganggu yang mudah tertukar;
- petunjuk goresan huruf besar;
- petunjuk tulisan tangan huruf kecil;
- pengingat visual bentuk huruf;
- aktivitas nyata bersama pendamping.

Data lengkap A–Z berada di `lib/letters.ts`.

## Tracing

Tracing menggunakan kanvas sentuh responsif:

- dapat dipakai dengan jari, mouse, atau pena digital;
- menampilkan bentuk huruf besar dan kecil;
- menggunakan font tulisan tangan sederhana;
- memberikan jejak berwarna dan bercahaya;
- mendeteksi usaha mengikuti area huruf;
- menyediakan tombol ulangi;
- tidak memberikan nilai angka kepada anak;
- selalu mengizinkan latihan ulang.

Petunjuk gerak digunakan sebagai bantuan, bukan aturan gagal-lulus. Anak kidal
atau anak yang memakai strategi goresan berbeda tetap dapat menyelesaikan
aktivitas setelah mencoba.

## Rekaman suara

Rekaman suara dirancang sebagai cermin dengar–ucap:

- mikrofon meminta persetujuan pendamping;
- rekaman berlangsung sekitar empat detik;
- anak menirukan bunyi dan satu kata;
- hasil dapat diputar kembali;
- audio hanya berada di memori perangkat;
- audio tidak diunggah ke Supabase;
- audio hilang ketika halaman ditutup;
- tahap rekaman dapat dilewati;
- aplikasi tidak memberi skor otomatis pada pengucapan.

Basis data hanya menyimpan penanda bahwa latihan suara pernah dicoba.

## Progres

Progres huruf disimpan langsung pada perangkat agar fitur tetap dapat dicoba
ketika migrasi Supabase belum diterapkan. Setelah tabel `letter_attempts`
tersedia, progres juga disinkronkan ke akun orang tua.

Dashboard orang tua menampilkan:

- jumlah huruf yang sudah dijelajahi;
- daftar huruf yang sudah selesai;
- rekomendasi pengulangan;
- penegasan bahwa rekaman suara tidak disimpan.

Status ini menggambarkan pengalaman yang sudah dicoba, bukan kemampuan membaca
atau diagnosis perkembangan.

## Pola rekomendasi

Urutan rekomendasi:

1. huruf dalam nama anak;
2. huruf vokal yang belum dijelajahi;
3. huruf lain yang belum dijelajahi;
4. pengulangan huruf lama pada hari berikutnya.

Satu hari cukup satu huruf baru dan dua huruf lama. Anak tidak perlu
menyelesaikan A–Z secepat mungkin.

## Efek visual

Kebun Huruf memakai efek meriah tetapi menghindari kilatan cepat:

- pohon huruf dan bunga alfabet;
- huruf hidup dan maskot;
- partikel huruf mengambang;
- lingkaran bunyi;
- gelombang mikrofon;
- jejak tracing bercahaya;
- portal menuju aktivitas nyata;
- bunga, medali, mahkota, dan kembang api huruf.

Seluruh animasi mengikuti pengaturan `prefers-reduced-motion` perangkat.

