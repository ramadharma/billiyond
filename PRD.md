# PRD Billiyond

Billiyond adalah money tracker pribadi untuk mencatat transaksi dari HP, mengecek saldo setiap pocket, dan melihat perkembangan tabungan serta investasi dari HP atau laptop. Buka data yang sama di setiap perangkat dengan PIN enam digit. Versi pertama memakai layanan Cloudflare paket gratis, harga saham yang diisi manual, dan harga BTC dari CoinGecko Demo.

## Akses dan data yang disimpan

- Saat pertama membuka Billiyond di suatu perangkat atau saat sesi berakhir, masukkan PIN enam digit. PIN adalah satu-satunya isian di layar pembuka. Tombol **Kunci Billiyond** mengakhiri sesi pada perangkat itu.
- Billiyond menyimpan transaksi, saldo, kategori, label wallet, serta data yang diperlukan untuk utang/piutang, goals, investasi, langganan, dan pengaturan. Nomor rekening, nomor kartu, NIK, email, nomor telepon, alamat, dan kredensial bank dikecualikan dari formulir dan model data. Untuk wallet, label seperti **BCA Harian** atau **Jago Dana Darurat** sudah cukup.
- Catatan bebas dan lampiran bersifat opsional. File bukti disimpan dalam bentuk yang diunggah. Sebelum mengunggah, gunakan salinan yang sudah menyamarkan nomor rekening, nama lengkap, atau identitas lain yang tercetak pada bukti.

## Dashboard

- Tampilkan total saldo tunai, saldo per wallet, serta pemasukan dan pengeluaran bulan berjalan. Tampilkan nilai investasi dan utang/piutang secara terpisah supaya saldo yang tersedia mudah dibaca.
- Tampilkan transaksi terbaru, progres goals, dan tagihan yang jatuh tempo dalam tujuh hari ke depan atau sudah lewat. Tagihan yang jatuh tempo hari ini atau sudah lewat punya tombol **Konfirmasi pembayaran**.
- Sediakan aksi **Tambah transaksi** dari dashboard dan halaman transaksi. Form dan daftar bisa dipakai di HP. Di desktop, laporan dan histori memakai tabel.

## Wallet, mata uang, dan transaksi

- Buat wallet dengan nama, nama penyedia opsional, jenis (Belanja, Tabungan, atau Investasi), mata uang, serta saldo dan tanggal awal. Setiap pocket dicatat sebagai wallet sendiri. Nama penyedia mengelompokkan wallet, misalnya Jago atau Bibit. Kalau saldo induk di aplikasi bank sudah mencakup pocket, masukkan hanya saldo yang belum dialokasikan untuk wallet induk di Billiyond.
- Atur kategori pemasukan dan pengeluaran. Wallet dan kategori bisa dibuat, diubah, dan dihapus jika belum dipakai. Arsipkan yang sudah dipakai agar histori tetap bisa dibaca. Wallet yang diarsipkan tetap muncul dalam ringkasan saldo selama masih punya saldo atau posisi terbuka. Pengarsipan wallet yang dipakai goal atau langganan aktif perlu pemindahan atau penutupan hubungan terlebih dahulu.
- Mata uang tampilan default adalah IDR dan bisa diganti di Pengaturan. Wallet menyimpan mata uang aslinya. Pengaturan tampilan mengonversi ringkasan tanpa mengubah nominal, mata uang, atau saldo yang tersimpan. Mata uang wallet dikunci setelah saldo awal atau mutasi pertama dicatat. Tanggal transaksi, periode laporan, dan jatuh tempo mengikuti waktu Jakarta.
- Tambah, edit, dan hapus transaksi dengan tanggal, nama, nominal, kategori untuk pemasukan/pengeluaran, wallet, serta catatan dan satu bukti opsional. Bukti bisa berupa foto atau PDF hingga 5 MB yang dibuka dari detail transaksi setelah Billiyond dibuka dengan PIN. Daftar transaksi bisa dicari berdasarkan nama dan difilter berdasarkan tanggal, jenis, kategori, atau wallet.
- Transfer membutuhkan wallet asal dan tujuan yang berbeda. Transfer beda mata uang menyimpan nominal yang benar-benar keluar dan masuk, serta biaya jika ada. Biaya dicatat sebagai pengeluaran tersendiri dalam operasi yang sama. Transfer Rp500.000 dari BCA ke GoPay mengurangi BCA dan menambah GoPay sebesar Rp500.000. Total saldo tunai dan angka pemasukan/pengeluaran tetap sama jika transfer sejenis berlangsung tanpa biaya.
- Saldo wallet berasal dari saldo awal dan semua mutasi. Saldo awal, transfer, pokok utang/piutang, serta jual beli aset dan setoran modal proyek punya jenis masing-masing agar angka pemasukan dan pengeluaran rutin mudah ditelusuri.

## Utang dan piutang

Buat catatan dengan jenis **Utang saya** atau **Piutang saya**, alias atau inisial pihak terkait, nominal pokok, tanggal, wallet yang menerima atau mengirim dana, serta tenggat opsional. Utang baru menambah saldo wallet penerima. Piutang baru mengurangi saldo wallet pengirim. Untuk catatan lama, masukkan nominal awal dan sisa saat mulai memakai Billiyond. Saldo awal wallet sudah mencakup pembayaran yang terjadi sebelum pencatatan dimulai.

Setiap pelunasan atau cicilan mencatat tanggal, nominal pokok, dan wallet pembayaran. Bayar utang mengurangi saldo wallet. Terima pembayaran piutang menambah saldo wallet. Pokok yang dibayar maksimal sebesar sisa pokok. Jika ada bunga atau biaya, catat nilainya terpisah sebagai pemasukan atau pengeluaran sesuai arah dana. Card menampilkan nominal awal, yang sudah dibayar, sisa, status, serta progress bar. Cicilan yang dikoreksi langsung memperbarui saldo dan progres.

Catatan utang/piutang bisa dihapus, baik yang masih berjalan maupun yang sudah lunas. Sisa pokok dan progresnya hilang, sedangkan mutasi pokok, cicilan, dan biaya yang sudah tercatat tetap ada di Transaksi dengan jenisnya masing-masing. Saldo wallet dan laporan arus kas tidak berubah, dan tiap mutasi bisa dihapus dari Transaksi.

## Goals dan tabungan

Satu goal ditautkan ke satu wallet khusus, dan satu wallet hanya bisa dipakai oleh satu goal. Jadi **Jago · Dana Darurat** dan **Bibit · Liburan** bisa punya target yang berbeda. Wallet juga bisa dipakai untuk tabungan umum tanpa target.

Goal menyimpan nama, target nominal dalam mata uang wallet, dan tenggat opsional. Untuk pocket tunai, progres mengikuti saldo wallet. Untuk pocket berisi investasi, progres memakai saldo tunai ditambah nilai posisi yang ditautkan ke pocket itu. Billiyond menampilkan waktu valuasi dan menandai progres sebagai perkiraan jika harga sudah lama, atau parsial jika ada posisi yang belum punya harga. Setoran, penarikan, dan perubahan harga bisa memengaruhi progres. Menutup goal tetap menyimpan histori wallet.

Detail goal menampilkan buku kas wallet goal dari yang terlama: tanggal, keterangan, uang masuk, uang keluar, dan saldo berjalan, diikuti total dan saldo akhir. Saldo awal wallet menjadi baris pertama pada tanggalnya. Untuk pocket investasi, beli dan jual aset tercatat sebagai kas keluar dan masuk, lalu nilai aset ditambahkan di bawah saldo akhir supaya hasilnya sama dengan nilai goal. **Export Excel** mengunduh buku kas itu sebagai `.xlsx`. **Add money** membuka formulir transfer ke wallet goal, sehingga setiap setoran tercatat sebagai transaksi. Untuk goal yang sudah ditutup, buku kas berhenti di tanggal penutupan. Di layar sempit, tabel bisa digeser ke samping dengan kolom keterangan tetap di tempat.

Goal bisa dibagikan lewat **Share**. Link acaknya membuka satu halaman tanpa PIN yang hanya bisa dilihat, berisi nama goal, progres, target, dan buku kasnya dengan nama transaksi, kategori, tanggal, dan nominal. Nama wallet, catatan, bukti transaksi, dan data lain di Billiyond tidak dikirim ke halaman itu. **Stop sharing** langsung mematikan link, dan link berikutnya selalu baru. Halaman ini ditandai agar tidak masuk mesin pencari.

## Investasi

### Saham, BTC, dan produk dengan harga manual

- Catat pembelian dan penjualan dengan tanggal, aset, jumlah saham atau unit, harga per unit, biaya, serta wallet yang membayar atau menerima dana. Posisi menyimpan wallet tempat aset dipegang, misalnya pocket investasi Bibit. Untuk aset yang sudah dimiliki, masukkan kuantitas dan biaya perolehan sebagai posisi awal tanpa mutasi wallet baru.
- Tampilkan jumlah yang masih dipegang, biaya perolehan posisi terbuka, dana bersih hasil penjualan, nilai saat ini, dan untung/rugi dalam nominal serta persen. Nilai saat ini adalah jumlah aset dikali harga terakhir. Untung/rugi terbuka adalah nilai saat ini dikurangi biaya perolehan posisi terbuka. Untung/rugi terealisasi dari penjualan memakai hasil bersih dikurangi biaya perolehan unit yang dijual. Persentase memakai biaya perolehan sebagai pembagi jika nilainya tersedia dan di atas nol. Biaya beli masuk biaya perolehan. Penjualan sebagian memakai biaya rata-rata tertimbang. Hitung untung/rugi posisi dalam mata uang aset dan simpan kurs aktual jika transaksi diselesaikan dalam mata uang wallet yang berbeda. Dividen tunai, jika dicatat, masuk ke wallet penerima dan tampil sebagai pendapatan investasi.
- Saat beli aset, saldo tunai turun dan posisi bertambah. Nilai posisi ikut dihitung satu kali di ringkasan investasi. Kalau juga ditampilkan pada progres goal, angka itu merupakan rincian kepemilikan yang sama.
- **BTC.** Ambil harga referensi secara otomatis melalui paket gratis CoinGecko Demo. Tampilkan waktu pembaruan harga yang dikirim penyedia. [CoinGecko Simple Price](https://docs.coingecko.com/demo/reference/simple-price) · [Paket CoinGecko](https://www.coingecko.com/en/api/pricing)
- **Saham IDX.** Masukkan harga per saham dan tanggal harga secara manual per kode saham. Satu pembaruan harga menghitung ulang nilai dan untung/rugi posisi yang memakai kode itu, termasuk progres goal terkait.
- **Produk lain, misalnya reksa dana Bibit.** Catat jumlah unit dan nilai per unit terakhir secara manual jika produk dipegang di pocket investasi atau goal.
- Simpan harga terakhir beserta sumber, mata uang, dan tanggal atau jam harga. Untuk BTC, Worker mencoba memperbarui harga saat ringkasan dibuka atau pengguna menekan **Perbarui harga BTC**. Semua perangkat berbagi cache dan batas satu percobaan setiap 15 menit, termasuk setelah permintaan gagal. Saat API gagal, tampilkan harga terakhir dengan keterangan usianya atau status **Harga belum tersedia** jika belum ada harga. Tandai total valuasi sebagai parsial jika ada posisi yang belum bisa dinilai. API harga hanya menerima kode aset dan mata uang. Posisi, transaksi, dan kredensial broker tetap di luar permintaan API harga.

### Investasi proyek pribadi

Catat nama proyek, tanggal dan nominal setoran modal, wallet sumber, estimasi return persentase jika ada, dan perkiraan tanggal pengembalian. Setiap pencairan menyimpan tanggal, wallet penerima, dan rincian pengembalian pokok serta hasil. Tampilkan total modal, pokok yang sudah kembali, sisa modal, hasil yang sudah diterima, dan status proyek. Proyeksi ditampilkan dengan label **Estimasi**. Sisa modal tampil sebagai modal yang masih tertanam, dengan valuasi proyek terbuka berdasarkan input manual jika tersedia.

Saat proyek ditutup, hitung untung/rugi final sebagai total dana yang kembali dikurangi total modal. Persentase return adalah untung/rugi final dibagi total modal. Penutupan dengan modal belum kembali mencatat sisanya sebagai kerugian. Sebagai contoh, modal Rp1.000.000 dengan total pencairan Rp1.100.000 menghasilkan return final 10%.

## Langganan

- Catat nama, nominal dan wallet default, kategori pengeluaran, tanggal tagihan pertama, serta jadwal bulanan atau tahunan. Bila tanggalnya tidak ada di bulan berikutnya, tagihan jatuh pada hari terakhir bulan itu dan kembali ke tanggal awal ketika tersedia.
- Setiap periode punya status **Akan datang**, **Jatuh tempo**, **Terlambat**, atau **Dibayar**. Tagihan yang lewat tetap bisa dikonfirmasi dari riwayat. Menonaktifkan langganan menghentikan periode baru dan mempertahankan riwayat pembayaran.
- Langganan aktif maupun nonaktif bisa dihapus. Tagihan yang belum dibayar ikut hilang, sedangkan pembayaran yang sudah tercatat menjadi transaksi pengeluaran biasa sehingga saldo wallet dan laporan arus kas tidak berubah.
- **Konfirmasi pembayaran** membuka modal berisi nominal, wallet, dan tanggal bayar. Nominal dan wallet terisi dari pengaturan langganan dan bisa dikoreksi sebelum menyimpan. Menyimpan membuat satu transaksi pengeluaran dan menautkannya ke periode tagihan. Konfirmasi ganda dari dua perangkat tetap menghasilkan satu pengeluaran. Perubahan atau pembatalan pembayaran memperbarui transaksi dan status tagihan dalam operasi yang sama.

## Date budget

- Jatah default Rp350.000 per minggu, Senin sampai Minggu waktu Jakarta. Sisa jatah tidak dibawa ke minggu berikutnya. Jatah dan angka wheel bisa diubah dan berlaku mulai minggu berjalan. Minggu yang sudah lewat memakai jatah lamanya.
- **Spin** memilih batas hari itu dari angka wheel yang masih muat di sisa jatah, dengan peluang yang sama. Jika semua angka wheel melebihi sisa jatah, batas hari itu sebesar sisa jatah. Jika jatah habis, Spin tersedia lagi hari Senin.
- Satu hari punya satu hasil spin di semua perangkat. Membatalkan spin mengembalikan jatah, dan spin ulang di hari yang sama mengacak lagi dari awal, jadi hasilnya bisa berbeda atau kebetulan sama.
- Spin tidak membuat transaksi atau mengubah saldo wallet. Pengeluaran dari wallet IDR masuk budget jika switch **Date budget** dinyalakan. Switch mati secara default dan tersedia di semua kategori pengeluaran.
- Setiap hari memotong jatah sebesar yang lebih besar antara hasil spin dan belanja budget hari itu. Transaksi yang melewati batas tetap tersimpan dan menampilkan peringatan.
- Halaman Date budget menampilkan jatah, hasil spin, belanja, sisa untuk ditabung (jatah dikurangi belanja), rincian harian, dan transaksi setiap minggu.

## Laporan dan ekspor Excel

- Laporan mendukung rentang tanggal dan filter wallet serta kategori. Bagian arus kas menampilkan pemasukan, pengeluaran, selisih, dan pengeluaran per kategori. Tampilkan mutasi lain seperti transfer, pokok utang/piutang, dan setoran atau pencairan investasi dengan jenisnya masing-masing. Saldo laporan dihitung hingga akhir periode. Ringkasan valuasi menunjukkan tanggal harga yang dipakai.
- Ringkasan saldo dan valuasi terkini memakai kurs referensi terakhir. Laporan arus kas memakai kurs pada tanggal transaksi atau kurs publikasi terdekat sebelumnya. Simpan pasangan, nilai, dan tanggal kurs yang dipakai. Jika kurs belum tersedia, tampilkan nilai asli dan tandai total konversi sebagai parsial. Nilai asli dan mata uangnya tetap tersedia di detail dan ekspor. [Frankfurter API](https://frankfurter.dev/)
- Unduh satu file `.xlsx` berisi Ringkasan, Transaksi, Wallet, Utang dan Piutang, Goals, Investasi, dan Langganan. Tab histori mengikuti periode laporan. Tab ringkasan posisi mencantumkan tanggal data agar bisa dibedakan dari arus kas periode terpilih. Simpan nominal sebagai angka dan sertakan kolom mata uang. Bukti transaksi tetap bisa dibuka dari Billiyond selama sesi aktif.

## Implementasi di Cloudflare

- **Frontend dan API.** HTML, CSS, dan JavaScript tanpa framework frontend. Satu Cloudflare Worker di paket Free menyajikan file statis dan API pada alamat `workers.dev`. [Workers Static Assets](https://developers.cloudflare.com/workers/static-assets/) · [Harga Workers](https://developers.cloudflare.com/workers/platform/pricing/)
- **Data.** Cloudflare D1 menyimpan data aplikasi dan pengaturan. HP dan laptop membaca data terbaru dari API saat halaman dibuka atau dimuat ulang. Simpan uang dalam satuan terkecil mata uang dan gunakan aritmetika desimal untuk kuantitas aset dan kurs. Simpan mutasi yang saling terkait secara atomik, misalnya dua sisi transfer atau konfirmasi tagihan beserta transaksi. [D1 Database API](https://developers.cloudflare.com/d1/worker-api/d1-database/)
- **Akses pribadi.** Atur PIN pilihan pemilik saat deploy sebagai Cloudflare Worker Secret. Worker memeriksa PIN di server, membatasi percobaan secara global dengan penghitung sementara di D1, lalu menerbitkan cookie sesi bertanda tangan dengan `Secure`, `HttpOnly`, `SameSite=Strict`, dan masa berlaku terbatas. Semua API, ekspor, dan unduhan bukti memerlukan sesi aktif, termasuk saat URL dibuka langsung. Worker hanya menyimpan PIN, kunci sesi, dan API key sebagai secret. Jangan tulis nilainya di kode, database, atau log. Rotasi PIN mencabut sesi lama. [Cloudflare Worker Secrets](https://developers.cloudflare.com/workers/configuration/secrets/) · [Cookie sesi](https://developer.mozilla.org/en-US/docs/Web/Security/Practical_implementation_guides/Cookies)
- **Bukti transaksi.** Simpan file di Cloudflare Workers KV Free dengan kuota penyimpanan 1 GB per akun. D1 menyimpan referensi file dan Worker memeriksa akses sebelum menyajikan file. Validasi tipe dan batas 5 MB saat unggah. Jika unggahan gagal atau kuota habis, transaksi tetap bisa disimpan dan pengguna mendapat alasan kegagalan. Saat mengganti lampiran, pertahankan file lama sampai file baru berhasil disimpan dan ditautkan. Lampiran baru dapat butuh waktu untuk muncul di perangkat yang mengakses lokasi Cloudflare berbeda. [Harga Workers KV](https://developers.cloudflare.com/kv/platform/pricing/) · [Cara kerja Workers KV](https://developers.cloudflare.com/kv/concepts/how-kv-works/)

## Urutan implementasi

1. Siapkan Worker, akses PIN, D1, wallet, dan kategori. Sambungkan input transaksi, transfer, dan bukti.
2. Buat utang/piutang, goals, dan langganan di atas catatan mutasi wallet. Sambungkan dashboard ke data yang sudah tercatat.
3. Buat pencatatan investasi, perhitungan untung/rugi, harga BTC otomatis, dan input harga saham manual. Lanjutkan ke konversi laporan dan ekspor Excel.
4. Uji alur pencatatan dari HP dan laptop sebelum memakai data asli.

## Kriteria penerimaan

| Skenario | Hasil yang harus terlihat |
| --- | --- |
| Buka Billiyond di perangkat baru dan coba akses URL laporan atau bukti langsung | Billiyond meminta PIN. PIN salah berulang memicu jeda. PIN benar membuka data, dan **Kunci Billiyond** mengakhiri akses pada perangkat itu. |
| Tambah transaksi di HP dan muat ulang di laptop | Transaksi dan saldo sama selama sesi aktif di kedua perangkat. Bukti baru bisa dibuka setelah sinkron dan tampil sebagai belum tersedia selama menunggu. |
| Unggah foto atau PDF yang melebihi batas atau saat kuota penuh | Billiyond menjelaskan kenapa file gagal diunggah dan pengguna masih bisa menyimpan transaksi. |
| Transfer antar-wallet, lalu edit nominal | Kedua saldo berubah sesuai nominal baru. Transfer muncul satu kali dalam daftar dan terpisah dari pemasukan serta pengeluaran rutin. |
| Ganti mata uang tampilan dari IDR ke USD | Ringkasan berubah mengikuti kurs dan rincian tetap memperlihatkan nominal asli. Transfer lintas mata uang mempertahankan nominal aktual di masing-masing wallet. |
| Lunasi sebagian utang dan piutang | Pokok tersisa berkurang dan progress bar pembayaran bertambah. Saldo wallet berkurang saat membayar utang dan bertambah saat menerima pembayaran piutang. |
| Setor uang ke satu pocket, lalu beli aset di pocket itu | Hanya goal yang terhubung yang berubah. Nilai goal mencakup tunai dan posisi yang masih dipegang tanpa menghitung modal dua kali. |
| Ubah harga saham manual, jual sebagian posisi, lalu simulasikan kegagalan API BTC | Harga saham beserta tanggalnya memperbarui nilai posisi dan untung/rugi terbuka. Biaya perolehan posisi tersisa dan untung/rugi terealisasi mengikuti penjualan. Untuk BTC, Billiyond tetap menampilkan harga terakhir dengan tanggalnya atau menunjukkan bahwa harga belum tersedia. |
| Catat pencairan sebagian lalu tutup proyek | Wallet menerima dana sesuai pembayaran. Sisa modal dan persentase hasil final mengikuti total dana aktual. |
| Konfirmasi tagihan yang sama dari dua perangkat | Modal menerima nominal dan wallet pilihan. Hanya satu transaksi pengeluaran yang tersimpan dan periode ditandai dibayar. |
| Unduh laporan periode yang dipilih | Excel membuka semua tab, kolom nominal bisa dijumlahkan, dan transaksi pada periode pilihan sesuai dengan laporan. |
