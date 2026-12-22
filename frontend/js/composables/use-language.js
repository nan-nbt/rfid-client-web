import { ref } from 'vue';

const LANGUAGE_KEY = 'rfid-client-language';
const supportedLanguages = ['en', 'id', 'zh'];

function readSavedLanguage() {
  try {
    const saved = localStorage.getItem(LANGUAGE_KEY);
    return supportedLanguages.includes(saved) ? saved : 'en';
  } catch {
    return 'en';
  }
}

export const language = ref(readSavedLanguage());
if (typeof document !== 'undefined') document.documentElement.lang = language.value === 'zh' ? 'zh-CN' : language.value;

const translations = {
  id: {
    'Application navigation': 'Navigasi aplikasi', 'Mass Batch Initialize Tag home': 'Beranda Inisialisasi Tag Massal',
    'Main menu': 'Menu utama', 'Example Sections': 'Bagian Contoh', 'Main Menus': 'Menu Utama', 'RFID API client': 'Klien RFID API',
    'Show navigation': 'Tampilkan navigasi', 'Hide navigation': 'Sembunyikan navigasi', 'Open menu pages': 'Halaman menu terbuka',
    'RFID PLATFORM': 'PLATFORM RFID', 'Sign in, connect a TCP RFID reader from the Configuration control, then choose a tag workflow. Reader configuration is shared across pages; each page keeps its own activity log.': 'Masuk, hubungkan pembaca RFID TCP melalui kontrol Konfigurasi, lalu pilih alur kerja tag. Konfigurasi pembaca digunakan bersama di semua halaman; setiap halaman memiliki log aktivitas sendiri.',
    'Shared reader configuration': 'Konfigurasi pembaca bersama', 'Set the reader IP, port, and RF power once. The same connection is available to both workflows.': 'Atur IP, port, dan daya RF pembaca satu kali. Koneksi yang sama tersedia untuk kedua alur kerja.',
    'Automatically initialize eligible tags with a zero EPC, or manually read, select, and write tags.': 'Inisialisasi tag yang memenuhi syarat dengan EPC nol secara otomatis, atau baca, pilih, dan tulis tag secara manual.',
    'Set four gate permissions, read inventory without writing, or write the selected authorization value to each detected tag.': 'Atur empat izin gerbang, baca inventaris tanpa menulis, atau tulis nilai otorisasi yang dipilih ke setiap tag yang terdeteksi.',
    'PLACEHOLDER PAGE': 'HALAMAN CONTOH', 'This page is ready for a future feature.': 'Halaman ini disiapkan untuk fitur mendatang.',
    'Reader connection settings': 'Pengaturan koneksi pembaca', 'Close reader configuration': 'Tutup konfigurasi pembaca', 'Close configuration': 'Tutup konfigurasi',
    'Reader connection': 'Koneksi pembaca', 'Manage the shared TCP reader connection and RF power for all workflows.': 'Kelola koneksi pembaca TCP bersama dan daya RF untuk semua alur kerja.',
    'Reader connection activity is shared across pages.': 'Aktivitas koneksi pembaca digunakan bersama di semua halaman.', 'Configurations': 'Konfigurasi', 'Manage reader configuration and settings.': 'Kelola konfigurasi dan pengaturan pembaca.',
    'Connect': 'Hubungkan', 'Disconnect': 'Putuskan', 'Connected': 'Terhubung', 'Disconnected': 'Terputus', 'Connecting…': 'Menghubungkan…',
    'Reader configuration': 'Konfigurasi pembaca', 'READER TUNNING': 'PENYESUAIAN PEMBACA', 'Connection': 'Koneksi', 'Connect using the reader IP address and port.': 'Hubungkan menggunakan alamat IP dan port pembaca.',
    'Reader IP': 'IP Pembaca', 'Port': 'Port', 'Sign-in is managed by Keycloak. RFID API calls use the app\'s service account.': 'Login dikelola oleh Keycloak. Panggilan RFID API menggunakan akun layanan aplikasi.',
    'RF power': 'Daya RF', 'Set reader RF power from 0 to 30.': 'Atur daya RF pembaca dari 0 sampai 30.', 'Reading reader settings…': 'Membaca pengaturan pembaca…', 'Antenna': 'Antena', 'Select the reader antennas to use.': 'Pilih antena pembaca yang akan digunakan.', 'Enabled antennas': 'Antena aktif', 'Current antenna selection loaded.': 'Pilihan antena saat ini dimuat.', 'Applying antenna settings…': 'Menerapkan pengaturan antena…', 'Antenna settings applied.': 'Pengaturan antena diterapkan.', 'Connect a reader to change antenna settings.': 'Hubungkan pembaca untuk mengubah pengaturan antena.', 'Could not read antenna settings:': 'Tidak dapat membaca pengaturan antena:', 'Could not update antenna settings:': 'Tidak dapat memperbarui pengaturan antena:', 'Power level': 'Tingkat daya',
    'Persist setting on reader': 'Simpan pengaturan pada pembaca', 'Apply': 'Terapkan', 'Connect a reader to change RF power.': 'Hubungkan pembaca untuk mengubah daya RF.', 'Current reader power is': 'Daya pembaca saat ini adalah', 'Could not read RF power:': 'Tidak dapat membaca daya RF:',
    'TAG TOOLS': 'ALAT TAG', 'Reader mode': 'Mode pembaca', 'Automatic': 'Otomatis', 'Manual': 'Manual', 'Automatic EPC initialization': 'Inisialisasi EPC otomatis',
    'Writes a zero EPC to each eligible tag found.': 'Menulis EPC nol ke setiap tag yang memenuhi syarat.', 'Reset counters': 'Atur ulang penghitung', 'Stop': 'Berhenti', 'Start': 'Mulai',
    'TAGS INITIALIZED THIS RUN': 'TAG DIINISIALISASI PADA PROSES INI', 'Each eligible TID+EPC record is counted after the API confirms its write. Tags already set to 24 zeros are skipped.': 'Setiap data TID+EPC yang memenuhi syarat dihitung setelah API mengonfirmasi penulisannya. Tag yang sudah berisi 24 angka nol akan dilewati.',
    'Manual tag operations': 'Operasi tag manual', 'Read inventory, write an EPC directly, or use a tag mask to target matching tags.': 'Baca inventaris, tulis EPC secara langsung, atau gunakan mask tag untuk memilih tag yang cocok.',
    'Read': 'Baca', 'Read tags': 'Baca tag', 'New EPC · 24 hex characters': 'EPC baru · 24 karakter heksadesimal', 'Write': 'Tulis', 'Write EPC': 'Tulis EPC', 'TAG MASK': 'MASK TAG',
    'Tag selection mask': 'Mask pemilihan tag', 'Filters inventory and limits write selection': 'Memfilter inventaris dan membatasi pemilihan penulisan', 'Memory bank': 'Bank memori',
    'Start address · bytes': 'Alamat awal · byte', 'Match data · hex bytes': 'Data pencocokan · byte heksadesimal', 'Set mask': 'Atur mask', 'Clear mask': 'Hapus mask',
    'No tags returned by this inventory scan.': 'Tidak ada tag dari pemindaian inventaris ini.', 'No inventory results yet. Select Read tags to scan.': 'Belum ada hasil inventaris. Pilih Baca tag untuk memindai.',
    'EPC values must contain exactly 24 hexadecimal characters (12 bytes). A write replaces the selected tag’s EPC.': 'Nilai EPC harus tepat 24 karakter heksadesimal (12 byte). Penulisan akan mengganti EPC tag yang dipilih.',
    'GATE AUTHORIZATION': 'OTORISASI GERBANG', 'Authorization switches': 'Sakelar otorisasi', 'Set the four gate permissions that make up the EPC authorization value.': 'Atur empat izin gerbang yang membentuk nilai otorisasi EPC.',
    'Current EPC suffix': 'Akhiran EPC saat ini', 'Authorized · 1': 'Diizinkan · 1', 'Unauthorized · 0': 'Tidak diizinkan · 0',
    'The suffix bits follow the switches from bottom to top in the reference image. Development Center only produces': 'Bit akhiran mengikuti urutan sakelar dari bawah ke atas pada gambar referensi. Development Center hanya menghasilkan',
    'RFID INVENTORY': 'INVENTARIS RFID', 'Scanned tags': 'Tag hasil pemindaian', 'Barcode Information': 'Informasi Barcode', 'Matches scanned RFID codes to barcode records from Oracle.': 'Cocokkan kode RFID hasil pemindaian dengan data barcode dari Oracle.', 'Barcode details are retrieved from Oracle using RFID codes from the scanned tags.': 'Detail barcode diambil dari Oracle menggunakan kode RFID dari tag yang dipindai.', 'Barcode': 'Kode Batang', 'Production Date': 'Tanggal Produksi', 'Spec. No.': 'No. Spesifikasi', 'Spec. Ver.': 'Versi Spesifikasi', 'Article': 'Artikel', 'Size': 'Ukuran', 'L/R': 'Kiri/Kanan', 'Scan Time': 'Waktu Pemindaian', 'In/Out': 'Masuk/Keluar', 'Stock': 'Stok', 'Position': 'Posisi', 'In/Out Date': 'Tanggal Masuk/Keluar', 'RFID Code': 'Kode RFID', 'DEM': 'DEM', 'Loading barcode information…': 'Memuat informasi barcode…', 'Start a scan to read barcode information.': 'Mulai pemindaian untuk membaca informasi barcode.', 'Barcode information lookup failed; retrying…': 'Pencarian informasi barcode gagal; mencoba kembali…', 'No barcode information available.': 'Informasi barcode tidak tersedia.', 'View each scanned RFID Code and its four-character EPC authorization value.': 'Lihat setiap Kode RFID yang dipindai dan nilai otorisasi EPC empat karakternya.',
    'Tag processing mode': 'Mode pemrosesan tag', 'Read Only': 'Hanya Baca', 'Written': 'Ditulis', 'Count:': 'Jumlah:', 'Record:': 'Data:', 'Clear table': 'Hapus tabel', 'Export data': 'Ekspor data',
    'TID': 'TID', 'RFID Code (20-hex)': 'Kode RFID (20 heks)', 'Authorization (EPC last 4)': 'Otorisasi (4 karakter terakhir EPC)',
    'No valid 24-hex EPCs returned by this inventory scan.': 'Tidak ada EPC 24 heks yang valid dari pemindaian inventaris ini.', 'Start a scan to read tags.': 'Mulai pemindaian untuk membaca tag.',
    'Scanning': 'Memindai', 'Idle': 'Siaga', 'Read Only displays inventory and never writes EPC data.': 'Hanya Baca menampilkan inventaris dan tidak pernah menulis data EPC.', 'Written mode writes the current four-bit value when a scanned tag does not already have it.': 'Mode Ditulis akan menulis nilai empat bit saat ini jika tag hasil pemindaian belum memilikinya.',
    'Log activity': 'Log aktivitas', 'ACTIVITY LOG': 'LOG AKTIVITAS', 'Clear log': 'Hapus log', 'entry': 'entri', 'entries': 'entri',
    'Requests and reader events will appear here.': 'Permintaan dan aktivitas pembaca akan muncul di sini.', 'Account': 'Akun', 'Theme': 'Tema', 'Color theme': 'Tema warna',
    'System': 'Sistem', 'Light': 'Terang', 'Dark': 'Gelap', 'Support contact': 'Kontak dukungan', 'Help': 'Bantuan', 'Sign out': 'Keluar',
    'Your account information from IAM': 'Informasi akun Anda dari IAM', 'Close profile': 'Tutup profil', 'Close contact information': 'Tutup informasi kontak', 'Close help': 'Tutup bantuan',
    'Contact Information': 'Informasi Kontak', 'RFID Client Web support contact': 'Kontak dukungan RFID Client Web', 'Name': 'Nama', 'Group': 'Grup', 'Email': 'Email', 'Extension': 'Ekstensi',
    'Quick start': 'Mulai cepat', 'Connect a reader and choose a workflow': 'Hubungkan pembaca dan pilih alur kerja', 'Connect a reader.': 'Hubungkan pembaca.',
    'Use the gear Configuration control at the bottom of the main frame to enter the reader IP and port, then connect.': 'Gunakan kontrol Konfigurasi bergambar roda gigi di bagian bawah bingkai utama untuk memasukkan IP dan port pembaca, lalu hubungkan.',
    'Choose a workflow.': 'Pilih alur kerja.', 'Open Mass Batch Initialize Tag to initialize eligible tags, or Gate Authorization Tag to read inventory and manage gate permissions.': 'Buka Inisialisasi Tag Massal untuk menginisialisasi tag yang memenuhi syarat, atau Otorisasi Tag Gerbang untuk membaca inventaris dan mengelola izin gerbang.',
    'Review activity.': 'Tinjau aktivitas.', 'Each workflow has its own activity log. Reader connection activity is shared in the Configuration panel.': 'Setiap alur kerja memiliki log aktivitas sendiri. Aktivitas koneksi pembaca tersedia bersama di panel Konfigurasi.',
    'Reader connection settings,': 'Pengaturan koneksi pembaca,', 'page': 'halaman', 'Close': 'Tutup',
    'Language': 'Bahasa', 'Session': 'Sesi', 'App authentication · no active session': 'Autentikasi aplikasi · tidak ada sesi aktif',
    'Applying RF power setting…': 'Menerapkan pengaturan daya RF…', 'Reader power set to': 'Daya pembaca diatur ke', 'and saved': 'dan disimpan', 'Could not update RF power:': 'Tidak dapat memperbarui daya RF:',
    'Connecting...': 'Menghubungkan...', 'Disconnecting...': 'Memutuskan koneksi...', 'Mass Batch Initialize Tag': 'Inisialisasi Tag Massal', 'Gate Authorization Tag': 'Otorisasi Tag Gerbang',
    'All Prohibited': 'Semua Dilarang', 'Entrance Gate': 'Gerbang Masuk', 'Development Center': 'Pusat Pengembangan', 'Sample Room': 'Ruang Sampel',
    'No mask set. EPC uses byte address 4; TID and USER use byte address 0.': 'Mask belum diatur. EPC menggunakan alamat byte 4; TID dan USER menggunakan alamat byte 0.',
    'Connect a reader to initialize tags.': 'Hubungkan pembaca untuk menginisialisasi tag.', 'Counters reset.': 'Penghitung diatur ulang.',
    'Example Menu #1': 'Menu Contoh #1', 'Example Menu #2': 'Menu Contoh #2', 'Example Menu #3': 'Menu Contoh #3',
    'PCCUID': 'PCCUID', 'Username': 'Nama Pengguna', 'Fullname': 'Nama Lengkap', 'Employee Type': 'Jenis Karyawan', 'Not provided by IAM': 'Tidak disediakan oleh IAM'
  },
  zh: {
    'Application navigation': '应用导航', 'Mass Batch Initialize Tag home': '批量初始化标签主页', 'Main menu': '主菜单', 'Example Sections': '示例部分', 'Main Menus': '主菜单', 'RFID API client': 'RFID API 客户端',
    'Show navigation': '显示导航', 'Hide navigation': '隐藏导航', 'Open menu pages': '打开的菜单页面', 'RFID PLATFORM': 'RFID 平台',
    'Sign in, connect a TCP RFID reader from the Configuration control, then choose a tag workflow. Reader configuration is shared across pages; each page keeps its own activity log.': '登录后，通过配置控件连接 TCP RFID 读写器，然后选择标签工作流。读写器配置在所有页面间共享；每个页面都有独立的活动日志。',
    'Shared reader configuration': '共享读写器配置', 'Set the reader IP, port, and RF power once. The same connection is available to both workflows.': '只需设置一次读写器 IP、端口和 RF 功率。两个工作流可共用此连接。',
    'Automatically initialize eligible tags with a zero EPC, or manually read, select, and write tags.': '自动将符合条件的标签初始化为零 EPC，或手动读取、选择并写入标签。',
    'Set four gate permissions, read inventory without writing, or write the selected authorization value to each detected tag.': '设置四项闸机权限，只读盘点，或将所选授权值写入检测到的标签。',
    'PLACEHOLDER PAGE': '占位页面', 'This page is ready for a future feature.': '此页面已为未来功能预留。', 'Reader connection settings': '读写器连接设置',
    'Close reader configuration': '关闭读写器配置', 'Close configuration': '关闭配置', 'Reader connection': '读写器连接', 'Manage the shared TCP reader connection and RF power for all workflows.': '管理所有工作流共用的 TCP 读写器连接和 RF 功率。',
    'Reader connection activity is shared across pages.': '读写器连接活动在各页面间共享。', 'Configurations': '配置', 'Manage reader configuration and settings.': '管理读写器配置和设置。', 'Connect': '连接', 'Disconnect': '断开连接', 'Connected': '已连接', 'Disconnected': '未连接', 'Connecting…': '正在连接…',
    'Reader configuration': '读写器配置', 'READER TUNNING': '读写器调节', 'Connection': '连接', 'Connect using the reader IP address and port.': '使用读写器 IP 地址和端口进行连接。', 'Reader IP': '读写器 IP', 'Port': '端口',
    'Sign-in is managed by Keycloak. RFID API calls use the app\'s service account.': '登录由 Keycloak 管理。RFID API 调用使用应用的服务账户。', 'RF power': 'RF 功率', 'Reading reader settings…': '正在读取读写器设置…', 'Antenna': '天线', 'Select the reader antennas to use.': '选择要使用的读写器天线。', 'Enabled antennas': '启用的天线', 'Current antenna selection loaded.': '已加载当前天线选择。', 'Applying antenna settings…': '正在应用天线设置…', 'Antenna settings applied.': '已应用天线设置。', 'Connect a reader to change antenna settings.': '连接读写器以更改天线设置。', 'Could not read antenna settings:': '无法读取天线设置：', 'Could not update antenna settings:': '无法更新天线设置：', 'Set reader RF power from 0 to 30.': '将读写器 RF 功率设置为 0 到 30。', 'Power level': '功率级别', 'Persist setting on reader': '在读写器上保存设置', 'Apply': '应用', 'Connect a reader to change RF power.': '连接读写器以更改 RF 功率。', 'Current reader power is': '当前读写器功率为', 'Could not read RF power:': '无法读取 RF 功率：',
    'TAG TOOLS': '标签工具', 'Reader mode': '读写器模式', 'Automatic': '自动', 'Manual': '手动', 'Automatic EPC initialization': '自动初始化 EPC', 'Writes a zero EPC to each eligible tag found.': '为找到的每个符合条件的标签写入零 EPC。', 'Reset counters': '重置计数器', 'Stop': '停止', 'Start': '开始',
    'TAGS INITIALIZED THIS RUN': '本次已初始化标签数', 'Each eligible TID+EPC record is counted after the API confirms its write. Tags already set to 24 zeros are skipped.': 'API 确认写入后，才会计入符合条件的 TID+EPC 记录。已设置为 24 个零的标签将被跳过。',
    'Manual tag operations': '手动标签操作', 'Read inventory, write an EPC directly, or use a tag mask to target matching tags.': '读取盘点、直接写入 EPC，或使用标签掩码筛选目标标签。', 'Read': '读取', 'Read tags': '读取标签', 'New EPC · 24 hex characters': '新 EPC · 24 个十六进制字符', 'Write': '写入', 'Write EPC': '写入 EPC', 'TAG MASK': '标签掩码', 'Tag selection mask': '标签选择掩码', 'Filters inventory and limits write selection': '筛选盘点结果并限制写入选择', 'Memory bank': '存储区', 'Start address · bytes': '起始地址 · 字节', 'Match data · hex bytes': '匹配数据 · 十六进制字节', 'Set mask': '设置掩码', 'Clear mask': '清除掩码',
    'No tags returned by this inventory scan.': '本次盘点扫描未返回标签。', 'No inventory results yet. Select Read tags to scan.': '暂无盘点结果。选择读取标签以开始扫描。', 'EPC values must contain exactly 24 hexadecimal characters (12 bytes). A write replaces the selected tag’s EPC.': 'EPC 值必须恰好包含 24 个十六进制字符（12 字节）。写入会替换所选标签的 EPC。',
    'GATE AUTHORIZATION': '闸机授权', 'Authorization switches': '授权开关', 'Set the four gate permissions that make up the EPC authorization value.': '设置构成 EPC 授权值的四项闸机权限。', 'Current EPC suffix': '当前 EPC 后缀', 'Authorized · 1': '已授权 · 1', 'Unauthorized · 0': '未授权 · 0',
    'The suffix bits follow the switches from bottom to top in the reference image. Development Center only produces': '后缀位按照参考图中从下到上的开关顺序排列。研发中心仅产生', 'RFID INVENTORY': 'RFID 盘点', 'Scanned tags': '已扫描标签', 'Barcode Information': '条码信息', 'Matches scanned RFID codes to barcode records from Oracle.': '将扫描到的 RFID 代码与 Oracle 中的条码记录进行匹配。', 'Barcode details are retrieved from Oracle using RFID codes from the scanned tags.': '条码详情根据扫描标签中的 RFID 代码从 Oracle 获取。', 'Barcode': '条码', 'Production Date': '生产日期', 'Spec. No.': '规格编号', 'Spec. Ver.': '规格版本', 'Article': '款号', 'Size': '尺码', 'L/R': '左/右', 'Scan Time': '扫描时间', 'In/Out': '进出', 'Stock': '库存', 'Position': '位置', 'In/Out Date': '进出日期', 'RFID Code': 'RFID 代码', 'DEM': 'DEM', 'Loading barcode information…': '正在加载条码信息…', 'Start a scan to read barcode information.': '开始扫描以读取条码信息。', 'Barcode information lookup failed; retrying…': '条码信息查询失败，正在重试…', 'No barcode information available.': '暂无条码信息。', 'View each scanned RFID Code and its four-character EPC authorization value.': '查看每个扫描到的 RFID 代码及其四字符 EPC 授权值。', 'Tag processing mode': '标签处理模式', 'Read Only': '只读', 'Written': '已写入', 'Count:': '数量：', 'Record:': '记录：', 'Clear table': '清空表格', 'Export data': '导出数据', 'TID': 'TID', 'RFID Code (20-hex)': 'RFID 代码（20 位十六进制）', 'Authorization (EPC last 4)': '授权（EPC 最后 4 位）', 'No valid 24-hex EPCs returned by this inventory scan.': '本次盘点扫描未返回有效的 24 位十六进制 EPC。', 'Start a scan to read tags.': '开始扫描以读取标签。', 'Read Only displays inventory and never writes EPC data.': '只读模式显示盘点结果，绝不写入 EPC 数据。', 'Written mode writes the current four-bit value when a scanned tag does not already have it.': '如果扫描到的标签尚未包含当前四位值，写入模式会将其写入。',
    'Log activity': '活动日志', 'ACTIVITY LOG': '活动日志', 'Clear log': '清除日志', 'entry': '条', 'entries': '条', 'Requests and reader events will appear here.': '请求和读写器事件将显示在此处。', 'Account': '账户', 'Theme': '主题', 'Color theme': '颜色主题', 'System': '跟随系统', 'Light': '浅色', 'Dark': '深色', 'Support contact': '支持联系人', 'Help': '帮助', 'Sign out': '退出登录', 'Your account information from IAM': '来自 IAM 的账户信息', 'Close profile': '关闭个人资料', 'Close contact information': '关闭联系信息', 'Close help': '关闭帮助', 'Contact Information': '联系信息', 'RFID Client Web support contact': 'RFID Client Web 支持联系人', 'Name': '姓名', 'Group': '部门', 'Email': '电子邮件', 'Extension': '分机', 'Quick start': '快速入门', 'Connect a reader and choose a workflow': '连接读写器并选择工作流', 'Connect a reader.': '连接读写器。',
    'Use the gear Configuration control at the bottom of the main frame to enter the reader IP and port, then connect.': '使用主框架底部的齿轮配置控件输入读写器 IP 和端口，然后连接。', 'Choose a workflow.': '选择工作流。', 'Open Mass Batch Initialize Tag to initialize eligible tags, or Gate Authorization Tag to read inventory and manage gate permissions.': '打开批量初始化标签以初始化符合条件的标签，或打开闸机授权标签以读取盘点并管理闸机权限。', 'Review activity.': '查看活动。', 'Each workflow has its own activity log. Reader connection activity is shared in the Configuration panel.': '每个工作流都有自己的活动日志。读写器连接活动在配置面板中共享。', 'Reader connection settings,': '读写器连接设置，', 'page': '页面', 'Close': '关闭',
    'Language': '语言', 'Session': '会话', 'App authentication · no active session': '应用身份验证 · 无活动会话',
    'Applying antenna settings…': '正在应用天线设置…', 'Antenna settings applied.': '已应用天线设置。', 'Connect a reader to change antenna settings.': '连接读写器以更改天线设置。', 'Current antenna selection loaded.': '已加载当前天线选择。', 'Could not read antenna settings:': '无法读取天线设置：', 'Could not update antenna settings:': '无法更新天线设置：', 'Applying RF power setting…': '正在应用 RF 功率设置…', 'Reader power set to': '读写器功率已设置为', 'and saved': '并已保存', 'Could not update RF power:': '无法更新 RF 功率：',
    'Connecting...': '正在连接...', 'Disconnecting...': '正在断开连接...', 'Scanning': '扫描中', 'Idle': '空闲', 'Mass Batch Initialize Tag': '批量初始化标签', 'Gate Authorization Tag': '闸机授权标签',
    'All Prohibited': '全部禁止', 'Entrance Gate': '入口闸机', 'Development Center': '研发中心', 'Sample Room': '样品室',
    'No mask set. EPC uses byte address 4; TID and USER use byte address 0.': '尚未设置掩码。EPC 使用字节地址 4；TID 和 USER 使用字节地址 0。',
    'Connect a reader to initialize tags.': '连接读写器以初始化标签。', 'Counters reset.': '计数器已重置。',
    'Example Menu #1': '示例菜单 #1', 'Example Menu #2': '示例菜单 #2', 'Example Menu #3': '示例菜单 #3',
    'PCCUID': 'PCCUID', 'Username': '用户名', 'Fullname': '全名', 'Employee Type': '员工类型', 'Not provided by IAM': 'IAM 未提供'
  }
};

export function setLanguage(value) {
  language.value = supportedLanguages.includes(value) ? value : 'en';
  document.documentElement.lang = language.value === 'zh' ? 'zh-CN' : language.value;
  try {
    localStorage.setItem(LANGUAGE_KEY, language.value);
  } catch {
    // Keep the selected language for this page when storage is unavailable.
  }
}

export function translate(key) {
  return translations[language.value]?.[key] || key;
}
