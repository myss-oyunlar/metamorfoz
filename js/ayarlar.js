// OYUNUN AYARLARI
// Bir sayıyı değiştir, dosyayı kaydet, sonra oyunu yenile (F5). Ne değişti?

const AYARLAR = {
  yemekSayisi: 10, // Büyümek için kaç canlı yemen gerekiyor
  canSayisi: 3,    // Kaç canın var
  hiz: 4,          // Ne kadar hızlı yüzüyorsun ya da yürüyorsun
  insanBoyu: 150,  // Kafesteki dalgıcın boyu
  kafesCani: 5,    // Köpek balığı bir kafesi kaç vuruşta kırar
  kafesOdulu: 3,   // Dalgıcı gemisine geri götürünce kaç yemek sayılır
};

// CANLILAR (küçükten büyüğe)
// Önce denizde başlarsın. Kraken olunca karaya çıkarsın!
//
// boy:        Ne kadar büyük olduğu. Sayılara dikkatli bak: bir desen var!
// renk:       kırmızı, turuncu, sarı, yeşil, açık mavi, mavi, lacivert, mor,
//             pembe, gri, koyu gri, beyaz, siyah, kahverengi
// saldirir:   Senden büyükse seni kovalar mı? (true = evet, false = hayır)
// kafesKirar: Bu canlıyken dalgıç kafeslerini kırabilir misin?
// yer:        'kara' yazanlar karada yaşar, yazmayanlar denizde.
// besin:      Sadece yemek, onu oynayamazsın.
// hiz, yemek: Bir canlıya özel yazarsan, o canlı için yukarıdaki ayar yerine bu geçerli olur.
const CANLILAR = [
  // DENİZ
  { ad: 'Besin',          sekil: 'besin',       boy: 0.5,  renk: 'sarı',       besin: true },
  { ad: 'Bakteri',        sekil: 'bakteri',     boy: 1,    renk: 'yeşil',      saldirir: true },
  { ad: 'Amip',           sekil: 'amip',        boy: 2,    renk: 'mor',        saldirir: true },
  { ad: 'Su Piresi',      sekil: 'supiresi',    boy: 4,    renk: 'açık mavi',  saldirir: true },
  { ad: 'Karides',        sekil: 'karides',     boy: 8,    renk: 'pembe',      saldirir: true },
  { ad: 'Palyaço Balığı', sekil: 'palyaco',     boy: 16,   renk: 'turuncu',    saldirir: true },
  { ad: 'Denizanası',     sekil: 'denizanasi',  boy: 32,   renk: 'pembe',      saldirir: true },
  { ad: 'Ahtapot',        sekil: 'ahtapot',     boy: 64,   renk: 'kırmızı',    saldirir: true },
  { ad: 'Ton Balığı',     sekil: 'ton',         boy: 128,  renk: 'lacivert',   saldirir: true },
  { ad: 'Yunus',          sekil: 'yunus',       boy: 256,  renk: 'gri',        saldirir: true },
  { ad: 'Köpek Balığı',   sekil: 'kopekbaligi', boy: 512,  renk: 'gri',        saldirir: true, kafesKirar: true },
  { ad: 'Megalodon',      sekil: 'megalodon',   boy: 1024, renk: 'koyu gri',   saldirir: true, kafesKirar: true },
  { ad: 'Mavi Balina',    sekil: 'balina',      boy: 2048, renk: 'mavi',       saldirir: false },
  { ad: 'Kraken',         sekil: 'kraken',      boy: 8192, renk: 'mor',        saldirir: true, kafesKirar: true, hiz: 2, yemek: 30 },

  // KARA
  { ad: 'Kırıntı',        sekil: 'besin',       boy: 0.5,  renk: 'kahverengi', besin: true, yer: 'kara' },
  { ad: 'Karınca',        sekil: 'karinca',     boy: 1,    renk: 'siyah',      saldirir: true, yer: 'kara' },
  { ad: 'Örümcek',        sekil: 'orumcek',     boy: 2,    renk: 'kahverengi', saldirir: true, yer: 'kara' },
  { ad: 'Kurbağa',        sekil: 'kurbaga',     boy: 4,    renk: 'yeşil',      saldirir: true, yer: 'kara' },
  { ad: 'Fare',           sekil: 'fare',        boy: 8,    renk: 'gri',        saldirir: true, yer: 'kara' },
  { ad: 'Tavşan',         sekil: 'tavsan',      boy: 16,   renk: 'beyaz',      saldirir: false, yer: 'kara' },
  { ad: 'Tilki',          sekil: 'tilki',       boy: 32,   renk: 'turuncu',    saldirir: true, yer: 'kara' },
  { ad: 'Kurt',           sekil: 'kurt',        boy: 64,   renk: 'gri',        saldirir: true, yer: 'kara' },
  { ad: 'Ayı',            sekil: 'ayi',         boy: 128,  renk: 'kahverengi', saldirir: true, yer: 'kara' },
  { ad: 'Timsah',         sekil: 'timsah',      boy: 256,  renk: 'koyu gri',   saldirir: true, yer: 'kara' },
  { ad: 'Fil',            sekil: 'fil',         boy: 512,  renk: 'gri',        saldirir: false, yer: 'kara' },
  { ad: 'T-Rex',          sekil: 'trex',        boy: 1024, renk: 'yeşil',      saldirir: true, yer: 'kara' },
  { ad: 'Ejderha',        sekil: 'ejderha',     boy: 4096, renk: 'kırmızı',    saldirir: true, yer: 'kara', hiz: 2 },
];
