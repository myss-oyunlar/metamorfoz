// OYUNUN AYARLARI
// Bir sayıyı değiştir, dosyayı kaydet, sonra oyunu yenile (F5). Ne değişti?

const AYARLAR = {
  yemekSayisi: 10, // Büyümek için kaç canlı yemen gerekiyor
  canSayisi: 3,    // Kaç canın var
  hiz: 4,          // Ne kadar hızlı yüzüyorsun
  insanBoyu: 150,  // Kafesteki dalgıcın boyu
  kafesCani: 5,    // Köpek balığı bir kafesi kaç vuruşta kırar
  kafesOdulu: 3,   // Dalgıcı gemisine geri götürünce kaç yemek sayılır
};

// OKYANUSUN CANLILARI (küçükten büyüğe)
//
// boy:        Ne kadar büyük olduğu. Sayılara dikkatli bak: bir desen var!
// renk:       kırmızı, turuncu, sarı, yeşil, açık mavi, mavi, lacivert, mor,
//             pembe, gri, koyu gri, beyaz, siyah, kahverengi
// saldirir:   Senden büyükse seni kovalar mı? (true = evet, false = hayır)
// kafesKirar: Bu canlıyken dalgıç kafeslerini kırabilir misin?
// hiz:        Bir canlıya özel yazarsan, o canlı için yukarıdaki hız yerine bu geçerli olur.
//
// İlk satır (Besin) bakterinin yemeği, onu oynayamazsın.
const CANLILAR = [
  { ad: 'Besin',          sekil: 'besin',       boy: 0.5,  renk: 'sarı' },
  { ad: 'Bakteri',        sekil: 'bakteri',     boy: 1,    renk: 'yeşil',     saldirir: true },
  { ad: 'Amip',           sekil: 'amip',        boy: 2,    renk: 'mor',       saldirir: true },
  { ad: 'Su Piresi',      sekil: 'supiresi',    boy: 4,    renk: 'açık mavi', saldirir: true },
  { ad: 'Karides',        sekil: 'karides',     boy: 8,    renk: 'pembe',     saldirir: true },
  { ad: 'Palyaço Balığı', sekil: 'palyaco',     boy: 16,   renk: 'turuncu',   saldirir: true },
  { ad: 'Denizanası',     sekil: 'denizanasi',  boy: 32,   renk: 'pembe',     saldirir: true },
  { ad: 'Ahtapot',        sekil: 'ahtapot',     boy: 64,   renk: 'kırmızı',   saldirir: true },
  { ad: 'Ton Balığı',     sekil: 'ton',         boy: 128,  renk: 'lacivert',  saldirir: true },
  { ad: 'Yunus',          sekil: 'yunus',       boy: 256,  renk: 'gri',       saldirir: true },
  { ad: 'Köpek Balığı',   sekil: 'kopekbaligi', boy: 512,  renk: 'gri',       saldirir: true, kafesKirar: true },
  { ad: 'Megalodon',      sekil: 'megalodon',   boy: 1024, renk: 'koyu gri',  saldirir: true, kafesKirar: true },
  { ad: 'Mavi Balina',    sekil: 'balina',      boy: 2048, renk: 'mavi',      saldirir: false },
  { ad: 'Kraken',         sekil: 'kraken',      boy: 8192, renk: 'mor',       saldirir: true, kafesKirar: true, hiz: 2 },
];
