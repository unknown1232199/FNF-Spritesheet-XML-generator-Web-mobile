import { writable } from 'svelte/store';

export type Language = 'en' | 'es' | 'id';

const messages: Record<Language, Record<string, string>> = {
  en: {
    language:'Language', settings:'Settings', image:'Image', imagePadding:'Image Padding', clipToBoundingBox:'Clip to Bounding Box',
    animationPrefixing:'Animation Name Prefixing', useCharacterName:'Use character name as prefix', useCustomName:'Use custom name as prefix',
    customPrefix:'Custom Prefix', noPrefix:'Do not use a prefix', prefixExistingXml:'Use Prefix even if frame is imported from existing Spritesheet',
    trimDigits:'Number of digits to trim from the end while importing existing spritesheets', imageSequence:'Image Sequence Generation',
    uniqueFrames:'Only export Unique Frames when exporting as Image Sequence', darkMode:'Dark Mode', characterName:'Character Name:',
    spritesheetGeneration:'Spritesheet Generation', icongridGeneration:'Icongrid Generation', view:'View', viewXml:'View XML structure',
    viewAnimation:'View Animation', selectAll:'Select all', selection:'Selection', setAnimationPrefix:'Set animation prefix',
    deleteSelection:'Delete Selection', cloneSelection:'Clone Selection', toggleRange:'Toggle Select on Range', addPngs:'Add PNGs',
    addSpritesheet:'Add Spritesheet', generate:'Generate', generateXml:'Generate XML', generatePngSequence:'Generate PNG sequence',
    selectSpritesheetOrXml:'Select Spritesheet or XML file', spritesheetPng:'Spritesheet (.png)', xmlFile:'XML File (.xml)',
    spritesheetSelected:'Spritesheet selected:', xmlSelected:'XML selected:', addSpritesheetXml:'Add Spritesheet and XML',
    enterAnimationPrefix:'Enter animation prefix', setPrefix:'Set animation prefix', previous:'Previous', next:'Next', stop:'Stop',
    play:'Play', animation:'Animation', animationScale:'Animation Scale', delete:'Delete', legacyMode:'Legacy Mode',
    iconsSelected:'Number of icons selected:', clearIcons:'Clear Icons', addIcongrid:'Add Icongrid', clearIcongrid:'Clear Icongrid',
    addIcons:'Add Icons', generateIcongrid:'Generate Icongrid', creatingIcongrid:'Creating Icongrid....', xmlView:'XML View',
    saveAndClose:'Save and Close', prefix:'Prefix', width:'Width', height:'Height', frameX:'Frame X', frameY:'Frame Y',
    frameWidth:'Frame Width', frameHeight:'Frame Height', newImageWidth:'New Image Width', newImageHeight:'New Image Height',
    flipX:'Flip X', flipY:'Flip Y', selectedFrames:'You have selected', frames:'frames', modifySelection:'Modify selection',
    modifySelected:'Modify selected', modify:'Modify', noteExpression:'Note: You can enter a number or an expression like',
    expressionCurrent:'Expressions will be applied on the current value of each cell (by substituting',
    expressionBoolean:'You can flip boolean values by using the expression:', close:'Close', addingImages:'Adding images',
    generatingSpritesheet:'Generating spritesheet and XML....', zippingFrames:'Zipping individual frames....',
    pleaseSelectSpritesheet:'Please select a spritesheet', pleaseSelectXml:'Please select an XML',
    validFilename:'Please enter a valid filename as the name of your character!', addImages:'Please add some images/spritesheets!',
    noIcons:'No icons selected! Please select some icons', noIcongrid:'No Icongrid selected! Please select an icongrid',
    canvasError:'Please use a browser that supports canvas rendering! (like Chrome or Firefox)',
    languageEnglish:'English', languageSpanish:'Español', languageIndonesian:'Bahasa Indonesia'
  },
  es: {
    language:'Idioma', settings:'Ajustes', image:'Imagen', imagePadding:'Espaciado de imagen', clipToBoundingBox:'Ajustar al límite del fotograma',
    animationPrefixing:'Prefijo del nombre de animación', useCharacterName:'Usar el nombre del personaje como prefijo',
    useCustomName:'Usar un nombre personalizado como prefijo', customPrefix:'Prefijo personalizado', noPrefix:'No usar prefijo',
    prefixExistingXml:'Usar el prefijo también en fotogramas importados desde un Spritesheet existente',
    trimDigits:'Cantidad de dígitos que se eliminan del final al importar spritesheets existentes',
    imageSequence:'Generación de secuencia de imágenes', uniqueFrames:'Exportar solo fotogramas únicos al generar una secuencia de imágenes',
    darkMode:'Modo oscuro', characterName:'Nombre del personaje:', spritesheetGeneration:'Generar Spritesheet',
    icongridGeneration:'Generar Icongrid', view:'Vista', viewXml:'Ver estructura XML', viewAnimation:'Ver animación',
    selectAll:'Seleccionar todo', selection:'Selección', setAnimationPrefix:'Establecer prefijo de animación',
    deleteSelection:'Eliminar selección', cloneSelection:'Duplicar selección', toggleRange:'Alternar selección por rango',
    addPngs:'Agregar PNG', addSpritesheet:'Agregar Spritesheet', generate:'Generar', generateXml:'Generar XML',
    generatePngSequence:'Generar secuencia PNG', selectSpritesheetOrXml:'Seleccionar archivo Spritesheet o XML',
    spritesheetPng:'Spritesheet (.png)', xmlFile:'Archivo XML (.xml)', spritesheetSelected:'Spritesheet seleccionado:',
    xmlSelected:'XML seleccionado:', addSpritesheetXml:'Agregar Spritesheet y XML', enterAnimationPrefix:'Ingresar prefijo de animación',
    setPrefix:'Establecer prefijo de animación', previous:'Anterior', next:'Siguiente', stop:'Detener', play:'Reproducir',
    animation:'animación', animationScale:'Escala de animación', delete:'Eliminar', legacyMode:'Modo heredado',
    iconsSelected:'Cantidad de iconos seleccionados:', clearIcons:'Quitar iconos', addIcongrid:'Agregar Icongrid',
    clearIcongrid:'Quitar Icongrid', addIcons:'Agregar iconos', generateIcongrid:'Generar Icongrid',
    creatingIcongrid:'Creando Icongrid....', xmlView:'Vista XML', saveAndClose:'Guardar y cerrar', prefix:'Prefijo',
    width:'Ancho', height:'Alto', frameX:'Posición X', frameY:'Posición Y', frameWidth:'Ancho del fotograma',
    frameHeight:'Alto del fotograma', newImageWidth:'Nuevo ancho de imagen', newImageHeight:'Nuevo alto de imagen',
    flipX:'Voltear X', flipY:'Voltear Y', selectedFrames:'Fotogramas seleccionados:', frames:'fotogramas',
    modifySelection:'Modificar selección', modifySelected:'Modificar seleccionados', modify:'Modificar',
    noteExpression:'Nota: Podés ingresar un número o una expresión como',
    expressionCurrent:'Las expresiones se aplican al valor actual de cada celda (reemplazando',
    expressionBoolean:'Podés invertir valores booleanos usando la expresión:', close:'Cerrar', addingImages:'Agregando imágenes',
    generatingSpritesheet:'Generando Spritesheet y XML....', zippingFrames:'Comprimiendo fotogramas individuales....',
    pleaseSelectSpritesheet:'Seleccioná un Spritesheet', pleaseSelectXml:'Seleccioná un XML',
    validFilename:'Ingresá un nombre de archivo válido para el personaje.', addImages:'Agregá algunas imágenes o spritesheets.',
    noIcons:'No hay iconos seleccionados. Seleccioná algunos iconos.', noIcongrid:'No hay ningún Icongrid seleccionado. Seleccioná uno.',
    canvasError:'Usá un navegador compatible con Canvas, como Chrome o Firefox.',
    languageEnglish:'English', languageSpanish:'Español', languageIndonesian:'Bahasa Indonesia'
  },
  id: {
    language:'Bahasa', settings:'Pengaturan', image:'Gambar', imagePadding:'Jarak gambar', clipToBoundingBox:'Pangkas ke batas bingkai',
    animationPrefixing:'Awalan nama animasi', useCharacterName:'Gunakan nama karakter sebagai awalan',
    useCustomName:'Gunakan nama khusus sebagai awalan', customPrefix:'Awalan khusus', noPrefix:'Jangan gunakan awalan',
    prefixExistingXml:'Gunakan awalan juga untuk bingkai dari Spritesheet yang sudah ada',
    trimDigits:'Jumlah digit yang dihapus dari akhir saat mengimpor spritesheet', imageSequence:'Pembuatan urutan gambar',
    uniqueFrames:'Ekspor hanya bingkai unik saat membuat urutan gambar', darkMode:'Mode gelap', characterName:'Nama karakter:',
    spritesheetGeneration:'Buat Spritesheet', icongridGeneration:'Buat Icongrid', view:'Tampilan', viewXml:'Lihat struktur XML',
    viewAnimation:'Lihat animasi', selectAll:'Pilih semua', selection:'Pilihan', setAnimationPrefix:'Atur awalan animasi',
    deleteSelection:'Hapus pilihan', cloneSelection:'Duplikat pilihan', toggleRange:'Ubah pilihan berdasarkan rentang',
    addPngs:'Tambah PNG', addSpritesheet:'Tambah Spritesheet', generate:'Buat', generateXml:'Buat XML',
    generatePngSequence:'Buat urutan PNG', selectSpritesheetOrXml:'Pilih file Spritesheet atau XML',
    spritesheetPng:'Spritesheet (.png)', xmlFile:'File XML (.xml)', spritesheetSelected:'Spritesheet dipilih:',
    xmlSelected:'XML dipilih:', addSpritesheetXml:'Tambah Spritesheet dan XML', enterAnimationPrefix:'Masukkan awalan animasi',
    setPrefix:'Atur awalan animasi', previous:'Sebelumnya', next:'Berikutnya', stop:'Hentikan', play:'Putar',
    animation:'animasi', animationScale:'Skala animasi', delete:'Hapus', legacyMode:'Mode lama',
    iconsSelected:'Jumlah ikon yang dipilih:', clearIcons:'Hapus ikon', addIcongrid:'Tambah Icongrid',
    clearIcongrid:'Hapus Icongrid', addIcons:'Tambah ikon', generateIcongrid:'Buat Icongrid',
    creatingIcongrid:'Membuat Icongrid....', xmlView:'Tampilan XML', saveAndClose:'Simpan dan tutup', prefix:'Awalan',
    width:'Lebar', height:'Tinggi', frameX:'Posisi X', frameY:'Posisi Y', frameWidth:'Lebar bingkai',
    frameHeight:'Tinggi bingkai', newImageWidth:'Lebar gambar baru', newImageHeight:'Tinggi gambar baru',
    flipX:'Balik X', flipY:'Balik Y', selectedFrames:'Bingkai yang dipilih:', frames:'bingkai',
    modifySelection:'Ubah pilihan', modifySelected:'Ubah yang dipilih', modify:'Ubah',
    noteExpression:'Catatan: Anda dapat memasukkan angka atau ekspresi seperti',
    expressionCurrent:'Ekspresi diterapkan pada nilai saat ini di setiap sel (dengan mengganti',
    expressionBoolean:'Anda dapat membalik nilai boolean menggunakan ekspresi:', close:'Tutup', addingImages:'Menambahkan gambar',
    generatingSpritesheet:'Membuat Spritesheet dan XML....', zippingFrames:'Mengemas bingkai satu per satu....',
    pleaseSelectSpritesheet:'Pilih Spritesheet terlebih dahulu', pleaseSelectXml:'Pilih file XML terlebih dahulu',
    validFilename:'Masukkan nama file yang valid untuk karakter Anda.', addImages:'Tambahkan beberapa gambar atau spritesheet.',
    noIcons:'Belum ada ikon yang dipilih. Pilih beberapa ikon.', noIcongrid:'Belum ada Icongrid yang dipilih. Pilih satu.',
    canvasError:'Gunakan browser yang mendukung Canvas, seperti Chrome atau Firefox.',
    languageEnglish:'English', languageSpanish:'Español', languageIndonesian:'Bahasa Indonesia'
  }
};

function detectLanguage(): Language {
  if (typeof localStorage !== 'undefined') {
    const saved = localStorage.getItem('fnf-sprite-maker-language');
    if (saved === 'en' || saved === 'es' || saved === 'id') return saved;
  }
  if (typeof navigator !== 'undefined') {
    const preferred = navigator.language.toLowerCase();
    if (preferred.startsWith('es')) return 'es';
    if (preferred.startsWith('id')) return 'id';
  }
  return 'en';
}

export const locale = writable<Language>(detectLanguage());

if (typeof localStorage !== 'undefined') {
  locale.subscribe((language) => {
    localStorage.setItem('fnf-sprite-maker-language', language);
    if (typeof document !== 'undefined') document.documentElement.lang = language;
  });
}

export function t(key: string, language: Language = 'en'): string {
  return messages[language][key] || messages.en[key] || key;
}
