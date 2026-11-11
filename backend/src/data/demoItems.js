// Demo catalogue. Every record points at an original photograph stored in
// frontend/public/assets/items and is seeded by src/scripts/seed.js. Public IDs
// carry the DEMO marker so the UI and API can label these as sample records.

const LOCATIONS = {
  librarySteps: { name: 'Central Library steps', lat: 22.7199, lng: 75.858 },
  libraryHelpDesk: { name: 'Central Library help desk', lat: 22.7201, lng: 75.8578 },
  libraryReading: { name: 'Central Library reading room', lat: 22.7196, lng: 75.8577 },
  libraryFloor1: { name: 'Central Library first floor', lat: 22.7197, lng: 75.8575 },
  libraryGroupStudy: { name: 'Central Library group study area', lat: 22.7198, lng: 75.8579 },
  libraryComputer: { name: 'Central Library computer area', lat: 22.7195, lng: 75.8581 },
  libraryWindowsill: { name: 'Central Library windowsill', lat: 22.7194, lng: 75.8576 },
  libraryEntrance: { name: 'Central Library entrance', lat: 22.72, lng: 75.8574 },
  canteen: { name: 'College canteen', lat: 22.721, lng: 75.8555 },
  canteenSeating: { name: 'College canteen seating area', lat: 22.7212, lng: 75.8552 },
  canteenCounter: { name: 'College canteen counter', lat: 22.7211, lng: 75.8554 },
  computerLab1: { name: 'Computer lab 1', lat: 22.7185, lng: 75.8565 },
  computerLab2: { name: 'Computer lab 2', lat: 22.7184, lng: 75.8563 },
  computerLab3: { name: 'Computer lab 3', lat: 22.7183, lng: 75.8561 },
  itBlockLab: { name: 'IT block computer lab', lat: 22.7182, lng: 75.8562 },
  classroomB102: { name: 'Classroom B-102', lat: 22.7203, lng: 75.8568 },
  classroomCorridor: { name: 'Classroom block corridor', lat: 22.7205, lng: 75.857 },
  classroomBench: { name: 'Classroom block bench', lat: 22.7204, lng: 75.8569 },
  classroomDesk: { name: 'Classroom building desk', lat: 22.7206, lng: 75.8567 },
  classroomBuilding: { name: 'Classroom building', lat: 22.7205, lng: 75.8567 },
  seminarHall: { name: 'Seminar hall', lat: 22.719, lng: 75.8585 },
  seminarHall2: { name: 'Seminar hall 2', lat: 22.7191, lng: 75.8583 },
  seminarHallCorridor: { name: 'Seminar hall corridor', lat: 22.7192, lng: 75.8584 },
  seminarWashroom: { name: 'Seminar hall washroom', lat: 22.7189, lng: 75.8586 },
  auditoriumLobby: { name: 'Auditorium lobby', lat: 22.7192, lng: 75.8587 },
  auditoriumFountain: { name: 'Auditorium entrance fountain', lat: 22.7193, lng: 75.8588 },
  mainGate: { name: 'College main gate', lat: 22.7225, lng: 75.859 },
  twoWheelerParking: { name: 'Two-wheeler parking', lat: 22.7218, lng: 75.8585 },
  cycleStand: { name: 'Cycle stand', lat: 22.722, lng: 75.8588 },
  sportsGround: { name: 'Sports ground', lat: 22.7178, lng: 75.8548 },
  sportsGroundBench: { name: 'Sports ground bench', lat: 22.7179, lng: 75.8549 },
  sportsGroundTable: { name: 'Sports ground table', lat: 22.7177, lng: 75.8547 },
  sportsBleachers: { name: 'Sports ground bleachers', lat: 22.7181, lng: 75.8551 },
  sportsComplex: { name: 'Sports complex store room', lat: 22.7175, lng: 75.8545 },
  gym: { name: 'Gymnasium entrance', lat: 22.718, lng: 75.855 },
  hostel: { name: 'Hostel block A entrance', lat: 22.724, lng: 75.8575 },
  adminReception: { name: 'Admin block reception', lat: 22.72, lng: 75.8595 },
  amphitheatre: { name: 'Amphitheatre', lat: 22.7215, lng: 75.857 },
  garden: { name: 'Campus garden', lat: 22.7219, lng: 75.8566 },
  stationeryShop: { name: 'Stationery shop counter', lat: 22.7222, lng: 75.856 }
};

function at(key) {
  const spot = LOCATIONS[key];
  if (!spot) throw new Error(`Unknown demo location: ${key}`);
  return spot;
}

const demoItems = [
  // ---------- Lost reports ----------
  {
    image: 'wallet-01.webp',
    publicId: 'TFL-DEMO-0001',
    type: 'lost',
    title: 'Black leather bifold wallet',
    category: 'wallet',
    color: 'black',
    description:
      'Lost a black leather bifold wallet somewhere between the library steps and the reading room. It has a small tear on the coin pocket and holds my student ID and library card.',
    features: 'small tear on the inner coin pocket; slightly worn corners',
    privateNotes:
      'Contains my student ID and library card. Initials A.R. are written in blue ink on the inner flap.',
    location: at('librarySteps'),
    daysAgo: 2,
    reporter: 'user'
  },
  {
    image: 'android-phone-01.webp',
    publicId: 'TFL-DEMO-1001',
    type: 'lost',
    title: 'Sky-blue Android phone in a silicone case',
    category: 'electronics',
    color: 'light blue',
    description:
      'Lost a light blue Android phone in a soft blue silicone case near the library reading room. The screen protector has a small chip at the top-right corner.',
    features: 'blue silicone case; chipped screen protector at the top right',
    privateNotes:
      'Lock screen shows a photo of a golden retriever. A small TF sticker is on the back under the case.',
    location: at('libraryReading'),
    daysAgo: 5,
    reporter: 'user'
  },
  {
    image: 'backpack-01.webp',
    publicId: 'TFL-DEMO-1002',
    type: 'lost',
    title: 'Navy blue backpack with two front pockets',
    category: 'bag',
    color: 'navy blue',
    description:
      'Lost a navy blue backpack with two zipped front pockets and padded shoulder straps, last seen in the canteen seating area during lunch.',
    features: 'two front zip pockets; grey lining; small white paint mark on the left strap',
    privateNotes: 'A blue spiral notebook and a black calculator are inside the main compartment.',
    location: at('canteenSeating'),
    daysAgo: 4,
    reporter: 'user'
  },
  {
    image: 'books-01.webp',
    publicId: 'TFL-DEMO-1003',
    type: 'lost',
    title: 'Stack of three hardcover textbooks',
    category: 'documents',
    color: 'blue, green and maroon',
    description:
      'Lost a stack of three hardcover books with blue, green and maroon covers after a study session in the library. A folded index card marks a chapter in the blue book.',
    features: 'three hardcover books; folded index card in the blue book',
    privateNotes: 'The green book has a handwritten revision timetable with my name inside.',
    location: at('libraryFloor1'),
    daysAgo: 14,
    reporter: 'user',
    status: 'recovered',
    recoveryStatus: 'recovered'
  },
  {
    image: 'camera-01.webp',
    publicId: 'TFL-DEMO-1004',
    type: 'lost',
    title: 'Black compact digital camera',
    category: 'electronics',
    color: 'black',
    description:
      'Lost a black compact digital camera with a black wrist strap, last used during the photography club walk near the amphitheatre.',
    features: 'retractable lens; black wrist strap; small silver shutter button',
    privateNotes: 'A 32 GB memory card is inside. My camera bag has a yellow zipper pull.',
    location: at('amphitheatre'),
    daysAgo: 7,
    reporter: 'user'
  },
  {
    image: 'charger-01.webp',
    publicId: 'TFL-DEMO-1005',
    type: 'lost',
    title: 'White USB-C wall charger with cable',
    category: 'electronics',
    color: 'white',
    description:
      'Lost a white USB-C wall charger with its white charging cable in the canteen. The cable has a small piece of blue tape near the connector.',
    features: 'white charging cable with blue tape near the USB-C end',
    privateNotes: 'The charger block has a tiny scratch on the left prong.',
    location: at('canteen'),
    daysAgo: 2,
    reporter: 'user'
  },
  {
    image: 'college-id-01.webp',
    publicId: 'TFL-DEMO-1006',
    type: 'lost',
    title: 'College ID card in a clear holder',
    category: 'id-card',
    color: 'blue and white',
    description:
      'Lost my college ID card inside a clear plastic holder attached to a black lanyard, somewhere between the classroom block and the library.',
    features: 'black lanyard with a metal clip; blue ID card with a barcode',
    privateNotes: 'Name on the card is A. Rathore. The back has my bus pass sticker.',
    location: at('classroomCorridor'),
    daysAgo: 1,
    reporter: 'user'
  },
  {
    image: 'diary-01.webp',
    publicId: 'TFL-DEMO-1007',
    type: 'lost',
    title: 'Brown leather-bound diary',
    category: 'documents',
    color: 'brown',
    description:
      'Lost a brown leather-bound diary with an elastic closure near the seminar hall. Most pages are blank apart from a few class notes.',
    features: 'brown leather cover; black elastic band; thin brown ribbon marker',
    privateNotes: 'My timetable is on the first page and a photo is tucked into the back cover.',
    location: at('seminarHall'),
    daysAgo: 9,
    reporter: 'user'
  },
  {
    image: 'earphones-01.webp',
    publicId: 'TFL-DEMO-1008',
    type: 'lost',
    title: 'White wired earphones with 3.5 mm jack',
    category: 'electronics',
    color: 'white',
    description:
      'Lost a pair of white wired earphones with a standard 3.5 mm jack in the library reading room. The left earbud has a small blue dot.',
    features: 'white cable; small blue dot on the left earbud; in-line microphone',
    privateNotes: 'There is a tiny knot in the cable near the jack that I cannot undo.',
    location: at('libraryReading'),
    daysAgo: 5,
    reporter: 'user'
  },
  {
    image: 'handbag-01.webp',
    publicId: 'TFL-DEMO-1009',
    type: 'lost',
    title: 'Tan leather handbag with shoulder strap',
    category: 'bag',
    color: 'tan',
    description:
      'Lost a tan leather handbag with a long shoulder strap near the main gate while waiting for a cab. It has a gold-tone clasp.',
    features: 'gold-tone clasp and rings; long detachable strap; soft creases',
    privateNotes:
      'A small red purse and my house keys were inside. There is a coffee stain on the inner lining.',
    location: at('mainGate'),
    daysAgo: 3,
    reporter: 'user'
  },
  {
    image: 'jacket-01.webp',
    publicId: 'TFL-DEMO-1010',
    type: 'lost',
    title: 'Navy blue zip-up hooded jacket',
    category: 'clothing',
    color: 'navy blue',
    description:
      'Lost a navy blue zip-up hooded jacket with a small tear at the left cuff, last left on a chair in classroom B-102.',
    features: 'small tear at the left cuff; plain metal zipper; drawstring hood',
    privateNotes: 'A folded bus ticket is in the left pocket.',
    location: at('classroomB102'),
    daysAgo: 2,
    reporter: 'user'
  },
  {
    image: 'laptop-01.webp',
    publicId: 'TFL-DEMO-1011',
    type: 'lost',
    title: 'Silver 14-inch laptop',
    category: 'electronics',
    color: 'silver',
    description:
      'Lost a silver 14-inch laptop with a plain grey sleeve in the IT block after a lab session. The lid has a small circular sticker.',
    features: 'small circular sticker on the lid; black keyboard; grey sleeve',
    privateNotes: 'The wallpaper is a mountain photo. My initials are on a sticker under the sleeve.',
    location: at('itBlockLab'),
    daysAgo: 3,
    reporter: 'user',
    status: 'under_review',
    recoveryStatus: 'in_progress'
  },
  {
    image: 'mobile-phone-01.webp',
    publicId: 'TFL-DEMO-1012',
    type: 'lost',
    title: 'Black smartphone in a clear case',
    category: 'electronics',
    color: 'black',
    description:
      'Lost a black smartphone in a clear protective case in the library reading room. The case has a small crack near the camera cut-out and the screen is switched off.',
    features: 'clear case with a cracked corner; black phone; no case branding',
    privateNotes:
      'The lock screen wallpaper is a city skyline at night. There is a small orange sticker on the SIM tray.',
    location: at('libraryReading'),
    daysAgo: 2,
    reporter: 'user'
  },
  {
    image: 'pen-drive-01.webp',
    publicId: 'TFL-DEMO-1013',
    type: 'lost',
    title: 'Silver and red USB pen drive',
    category: 'electronics',
    color: 'silver and red',
    description:
      'Lost a silver metal USB pen drive with a red plastic cap near the computer lab. The drive has a small blue LED and a scuff on the connector.',
    features: 'red cap; silver metal body; small scuff near the USB connector',
    privateNotes: 'Contains my semester project files and a folder named final-report.',
    location: at('computerLab2'),
    daysAgo: 6,
    reporter: 'user'
  },
  {
    image: 'power-bank-01.webp',
    publicId: 'TFL-DEMO-1014',
    type: 'lost',
    title: 'Grey 10,000 mAh power bank',
    category: 'electronics',
    color: 'dark grey',
    description:
      'Lost a dark grey 10,000 mAh power bank with a short black USB-C cable in the library. It has four small LED indicators.',
    features: 'four LED indicators; short black USB-C cable; matte finish',
    privateNotes:
      'There is a small scratch near the power button and a white sticker with my initials on the back.',
    location: at('libraryReading'),
    daysAgo: 4,
    reporter: 'user'
  },
  {
    image: 'purse-01.webp',
    publicId: 'TFL-DEMO-1015',
    type: 'lost',
    title: 'Red leather wristlet purse',
    category: 'wallet',
    color: 'red',
    description:
      'Lost a red leather wristlet purse with a gold-tone button closure near the canteen. It has a short wrist strap.',
    features: 'gold-tone button; short wrist strap; gold zip on the back pocket',
    privateNotes:
      'Contains a debit card, a small mirror and a folded receipt. The zipper pull has a tiny heart charm.',
    location: at('canteen'),
    daysAgo: 1,
    reporter: 'user'
  },
  {
    image: 'ring-01.webp',
    publicId: 'TFL-DEMO-1016',
    type: 'lost',
    title: 'Gold-tone ring with a clear stone',
    category: 'jewelry',
    color: 'gold',
    description:
      'Lost a thin gold-tone ring with a single clear stone in the washroom near the seminar hall. The band has a small scratch on the inside.',
    features: 'single clear stone; thin band; small scratch inside the band',
    privateNotes:
      'The ring belonged to my grandmother. It has a tiny 925 mark inside that is almost worn away.',
    location: at('seminarWashroom'),
    daysAgo: 3,
    reporter: 'user'
  },
  {
    image: 'smartwatch-01.webp',
    publicId: 'TFL-DEMO-1017',
    type: 'lost',
    title: 'Black smartwatch with square screen',
    category: 'electronics',
    color: 'black',
    description:
      'Lost a black smartwatch with a square screen and a black silicone strap near the gymnasium entrance. The strap has a small tear near the top lug.',
    features: 'square screen; black silicone strap; small tear near the top lug',
    privateNotes:
      'The watch face is set to a minimal analog display and the strap has an extra hole punched.',
    location: at('gym'),
    daysAgo: 2,
    reporter: 'user'
  },
  {
    image: 'spectacles-01.webp',
    publicId: 'TFL-DEMO-1018',
    type: 'lost',
    title: 'Black rectangular prescription glasses',
    category: 'accessories',
    color: 'black',
    description:
      'Lost a pair of black rectangular prescription glasses in a dark grey hard case, somewhere between the classroom block and the library.',
    features: 'black rectangular frames; dark grey hard case; small scuff on the right arm',
    privateNotes: 'The prescription is -2.5 in both eyes. The case has a small white R sticker.',
    location: at('classroomCorridor'),
    daysAgo: 6,
    reporter: 'user'
  },
  {
    image: 'sweater-01.webp',
    publicId: 'TFL-DEMO-1019',
    type: 'lost',
    title: 'Cream cable-knit sweater',
    category: 'clothing',
    color: 'cream',
    description:
      'Lost a cream cable-knit sweater with ribbed cuffs and hem in the library group study area. It was folded over the back of a chair.',
    features: 'cable-knit pattern; ribbed cuffs; small pulled thread on the left sleeve',
    privateNotes: 'The care label has my name written in blue ink inside the collar.',
    location: at('libraryGroupStudy'),
    daysAgo: 4,
    reporter: 'user'
  },
  {
    image: 'tiffin-box-01.webp',
    publicId: 'TFL-DEMO-1020',
    type: 'lost',
    title: 'Stainless steel three-tier tiffin carrier',
    category: 'other',
    color: 'silver',
    description:
      'Lost a stainless steel three-tier tiffin carrier with a metal handle near the canteen. The bottom tier has a small dent.',
    features: 'three stacked tiers; metal handle; small dent on the bottom tier',
    privateNotes: 'The middle tier has a folded paper napkin with a blue ink mark inside.',
    location: at('canteen'),
    daysAgo: 1,
    reporter: 'user'
  },
  {
    image: 'umbrella-01.webp',
    publicId: 'TFL-DEMO-1021',
    type: 'lost',
    title: 'Navy blue umbrella with wooden handle',
    category: 'other',
    color: 'navy blue',
    description:
      'Lost a navy blue compact umbrella with a curved wooden handle at the main gate on a rainy afternoon. It has a small tear near one rib.',
    features: 'curved wooden handle; small tear near one rib; navy canopy',
    privateNotes: 'A faded luggage tag with my initials is tied to the handle.',
    location: at('mainGate'),
    daysAgo: 13,
    reporter: 'user',
    status: 'recovered',
    recoveryStatus: 'recovered'
  },
  {
    image: 'usb-drive-01.webp',
    publicId: 'TFL-DEMO-1022',
    type: 'lost',
    title: 'Silver slider USB flash drive',
    category: 'electronics',
    color: 'silver',
    description:
      'Lost a silver metal USB flash drive with a sliding connector near the library computers. The drive has a small blue activity light.',
    features: 'sliding connector mechanism; small blue LED; silver body',
    privateNotes: 'It contains a folder named notes and a scanned copy of my bus pass.',
    location: at('libraryComputer'),
    daysAgo: 5,
    reporter: 'user'
  },
  {
    image: 'wireless-earbuds-01.webp',
    publicId: 'TFL-DEMO-1023',
    type: 'lost',
    title: 'White wireless earbuds with open case',
    category: 'electronics',
    color: 'white',
    description:
      'Lost a pair of white wireless earbuds and their open white charging case in the classroom building. One earbud was left beside the case.',
    features: 'white charging case; both earbuds; small scuff on the case lid',
    privateNotes: 'The right earbud has a tiny blue dot sticker.',
    location: at('classroomBuilding'),
    daysAgo: 2,
    reporter: 'user'
  },
  {
    image: 'wristwatch-01.webp',
    publicId: 'TFL-DEMO-1024',
    type: 'lost',
    title: 'Brown leather strap wristwatch',
    category: 'accessories',
    color: 'brown and white',
    description:
      'Lost an analog wristwatch with a white dial and a brown leather strap near the library entrance. The strap has a crease from wear.',
    features: 'white dial; brown leather strap; small crease on the strap',
    privateNotes: 'The back has an engraving with the initials A.R. and a 2022 date.',
    location: at('libraryEntrance'),
    daysAgo: 8,
    reporter: 'user'
  },
  {
    image: 'bicycle-helmet-01.webp',
    publicId: 'TFL-DEMO-1025',
    type: 'lost',
    title: 'Matte black bicycle helmet',
    category: 'other',
    color: 'black',
    description:
      'Lost a matte black bicycle helmet with ventilation slots and an adjustable chin strap near the cycle stand. There is a small scratch on the right side.',
    features: 'ventilation slots; adjustable chin strap; small scratch on the right side',
    privateNotes: 'A grey reflective sticker is on the back and my initials are in the padding.',
    location: at('cycleStand'),
    daysAgo: 3,
    reporter: 'user'
  },

  // ---------- Found reports ----------
  {
    image: 'wallet-02.webp',
    publicId: 'TFF-DEMO-0002',
    type: 'found',
    title: 'Tan leather bifold wallet',
    category: 'wallet',
    color: 'tan brown',
    description:
      'Found a tan leather bifold wallet on the floor near the library help desk, tucked inside a clear plastic sleeve. It was handed to the library lost-and-found desk.',
    features: 'visible stitching along the edges; soft creases',
    privateNotes: null,
    location: at('libraryHelpDesk'),
    daysAgo: 2,
    reporter: 'finder'
  },
  {
    image: 'bike-keys-01.webp',
    publicId: 'TFF-DEMO-2001',
    type: 'found',
    title: 'Bike key with black remote fob and lanyard',
    category: 'keys',
    color: 'black',
    description:
      'Found a motorcycle key attached to a black remote fob and a long black lanyard near the two-wheeler parking area. It is kept at the security cabin.',
    features: 'black remote fob with two buttons; long black lanyard; silver key blade',
    privateNotes: null,
    location: at('twoWheelerParking'),
    daysAgo: 1,
    reporter: 'finder'
  },
  {
    image: 'bracelet-01.webp',
    publicId: 'TFF-DEMO-2002',
    type: 'found',
    title: 'Silver-tone chain bracelet',
    category: 'jewelry',
    color: 'silver',
    description:
      'Found a thin silver-tone chain bracelet with a lobster clasp near the fountain outside the auditorium. It was handed to the lost-and-found desk.',
    features: 'fine oval chain links; lobster clasp',
    privateNotes: null,
    location: at('auditoriumFountain'),
    daysAgo: 10,
    reporter: 'finder',
    status: 'recovered',
    recoveryStatus: 'recovered'
  },
  {
    image: 'calculator-01.webp',
    publicId: 'TFF-DEMO-2003',
    type: 'found',
    title: 'Dark grey scientific calculator',
    category: 'stationery',
    color: 'dark grey',
    description:
      'Found a dark grey scientific calculator on a desk in computer lab 2 after the afternoon session. The screen is intact.',
    features: 'scientific function keys; faint scratch across the back cover',
    privateNotes: null,
    location: at('computerLab2'),
    daysAgo: 3,
    reporter: 'finder'
  },
  {
    image: 'cap-01.webp',
    publicId: 'TFF-DEMO-2004',
    type: 'found',
    title: 'Plain black baseball cap',
    category: 'clothing',
    color: 'black',
    description:
      'Found a plain black cotton baseball cap on a bench near the sports ground. There is no logo or name inside.',
    features: 'slightly curved brim; metal ventilation eyelets',
    privateNotes: null,
    location: at('sportsGroundBench'),
    daysAgo: 6,
    reporter: 'finder'
  },
  {
    image: 'computer-mouse-01.webp',
    publicId: 'TFF-DEMO-2005',
    type: 'found',
    title: 'White wireless computer mouse',
    category: 'electronics',
    color: 'white',
    description:
      'Found a white wireless computer mouse without a dongle on a desk in computer lab 1. It was left behind after the morning batch.',
    features: 'white body; grey scroll wheel; small scuff on the front edge',
    privateNotes: null,
    location: at('computerLab1'),
    daysAgo: 8,
    reporter: 'finder'
  },
  {
    image: 'documents-folder-01.webp',
    publicId: 'TFF-DEMO-2006',
    type: 'found',
    title: 'Bundle of documents with navy booklet',
    category: 'documents',
    color: 'navy and white',
    description:
      'Found a bundle of documents held together with a black rubber band near the admin block reception. It includes a navy passport-style booklet.',
    features: 'black rubber band; navy booklet in the middle; loose white sheets',
    privateNotes: null,
    location: at('adminReception'),
    daysAgo: 4,
    reporter: 'finder'
  },
  {
    image: 'file-folder-01.webp',
    publicId: 'TFF-DEMO-2007',
    type: 'found',
    title: 'Beige manila file folder with papers',
    category: 'documents',
    color: 'beige',
    description:
      'Found a beige manila file folder with a few loose white sheets tucked inside on a table in the classroom block. The tab is unlabelled.',
    features: 'worn edges; unlabelled tab; loose white sheets inside',
    privateNotes: null,
    location: at('classroomB102'),
    daysAgo: 2,
    reporter: 'finder'
  },
  {
    image: 'headphones-01.webp',
    publicId: 'TFF-DEMO-2008',
    type: 'found',
    title: 'Black over-ear headphones',
    category: 'electronics',
    color: 'black',
    description:
      'Found a pair of black over-ear headphones on a chair in the library group study area. The ear pads are slightly worn but intact.',
    features: 'padded ear cups; adjustable headband; no cable attached',
    privateNotes: null,
    location: at('libraryGroupStudy'),
    daysAgo: 11,
    reporter: 'finder'
  },
  {
    image: 'house-keys-01.webp',
    publicId: 'TFF-DEMO-2009',
    type: 'found',
    title: 'Bunch of brass keys with red tag',
    category: 'keys',
    color: 'brass and red',
    description:
      'Found a bunch of three brass keys on a steel ring with a bright red plastic key tag near the hostel gate. They are with the hostel warden.',
    features: 'three brass keys; red rectangular tag; silver split ring',
    privateNotes: null,
    location: at('hostel'),
    daysAgo: 1,
    reporter: 'finder'
  },
  {
    image: 'iphone-01.webp',
    publicId: 'TFF-DEMO-2010',
    type: 'found',
    title: 'Navy blue iPhone in a plain case',
    category: 'electronics',
    color: 'navy blue',
    description:
      'Found a navy blue iPhone in a plain navy silicone case on a windowsill in the corridor. The screen is locked and the phone has been switched off.',
    features: 'navy silicone case; triple camera arrangement; no visible engraving',
    privateNotes: null,
    location: at('seminarHallCorridor'),
    daysAgo: 6,
    reporter: 'finder'
  },
  {
    image: 'jewellery-box-01.webp',
    publicId: 'TFF-DEMO-2011',
    type: 'found',
    title: 'Burgundy velvet jewellery box',
    category: 'jewelry',
    color: 'burgundy',
    description:
      'Found a small burgundy velvet jewellery box with a gold-tone hinge on a bench near the auditorium. It is closed and has been handed to campus security.',
    features: 'gold-tone hinge; worn velvet at the corners',
    privateNotes: null,
    location: at('auditoriumLobby'),
    daysAgo: 5,
    reporter: 'finder',
    status: 'under_review',
    recoveryStatus: 'in_progress'
  },
  {
    image: 'lunch-box-01.webp',
    publicId: 'TFF-DEMO-2012',
    type: 'found',
    title: 'Blue plastic lunch box',
    category: 'other',
    color: 'blue',
    description:
      'Found a blue rectangular plastic lunch box with a hinged lid on a table near the canteen. It was washed and kept at the canteen counter.',
    features: 'blue lid with two side clips; slightly scratched base',
    privateNotes: null,
    location: at('canteenCounter'),
    daysAgo: 1,
    reporter: 'finder'
  },
  {
    image: 'mobile-phone-02.webp',
    publicId: 'TFF-DEMO-2013',
    type: 'found',
    title: 'Black smartphone with a yellowed clear case',
    category: 'electronics',
    color: 'black',
    description:
      'Found a black smartphone inside a clear case at the library help desk. The case looks slightly yellowed and has a crack near the camera cut-out. The phone is switched off.',
    features: 'yellowed clear case; cracked corner; single camera cut-out',
    privateNotes: null,
    location: at('libraryHelpDesk'),
    daysAgo: 2,
    reporter: 'finder'
  },
  {
    image: 'notebook-01.webp',
    publicId: 'TFF-DEMO-2014',
    type: 'found',
    title: 'Teal spiral notebook with red elastic',
    category: 'documents',
    color: 'teal',
    description:
      'Found a teal spiral-bound notebook closed with a red elastic band on a desk in the classroom block. The first page has handwritten class notes.',
    features: 'red elastic band; silver spiral binding; handwritten notes inside',
    privateNotes: null,
    location: at('classroomDesk'),
    daysAgo: 4,
    reporter: 'finder'
  },
  {
    image: 'other-misc-01.webp',
    publicId: 'TFF-DEMO-2015',
    type: 'found',
    title: 'Small cardboard parcel box',
    category: 'other',
    color: 'brown',
    description:
      'Found a small plain cardboard box with a white label and a coil of twine beside it near the stationery shop. The box is empty and unsealed.',
    features: 'white blank label; open flaps; coil of twine',
    privateNotes: null,
    location: at('stationeryShop'),
    daysAgo: 12,
    reporter: 'finder'
  },
  {
    image: 'pencil-box-01.webp',
    publicId: 'TFF-DEMO-2016',
    type: 'found',
    title: 'Light blue metal pencil box',
    category: 'stationery',
    color: 'light blue',
    description:
      'Found a light blue metal pencil box with a single latch on a bench outside the classroom block. It contains a few pencils and an eraser.',
    features: 'single metal latch; worn paint on the corners; pencils inside',
    privateNotes: null,
    location: at('classroomBench'),
    daysAgo: 7,
    reporter: 'finder'
  },
  {
    image: 'pet-accessories-01.webp',
    publicId: 'TFF-DEMO-2017',
    type: 'found',
    title: 'Red dog collar and matching leash',
    category: 'pet',
    color: 'red',
    description:
      'Found a red nylon dog collar with a silver buckle and a round blank tag, with a matching leash coiled beside it, near the campus garden.',
    features: 'silver buckle; round blank metal tag; matching red leash',
    privateNotes: null,
    location: at('garden'),
    daysAgo: 2,
    reporter: 'finder'
  },
  {
    image: 'school-bag-01.webp',
    publicId: 'TFF-DEMO-2018',
    type: 'found',
    title: 'Green school backpack with reflective strip',
    category: 'bag',
    color: 'green',
    description:
      'Found a green canvas school backpack with a reflective strip across the front pocket near the cycle stand. The main zip is broken on one side.',
    features: 'reflective silver strip; broken main zip pull; two side mesh pockets',
    privateNotes: null,
    location: at('cycleStand'),
    daysAgo: 3,
    reporter: 'finder'
  },
  {
    image: 'shoes-01.webp',
    publicId: 'TFF-DEMO-2019',
    type: 'found',
    title: 'Pair of white canvas sneakers',
    category: 'clothing',
    color: 'white',
    description:
      'Found a pair of white canvas low-top sneakers with slightly dirty soles near the sports ground. They were placed neatly beside the bleachers.',
    features: 'white laces; scuffed soles; faint grass stains on the left shoe',
    privateNotes: null,
    location: at('sportsBleachers'),
    daysAgo: 5,
    reporter: 'finder'
  },
  {
    image: 'small-toy-01.webp',
    publicId: 'TFF-DEMO-2020',
    type: 'found',
    title: 'Small brown teddy bear',
    category: 'other',
    color: 'brown',
    description:
      'Found a small brown plush teddy bear sitting on a windowsill in the library. It has a slightly worn nose and a stitched smile.',
    features: 'worn nose; stitched smile; soft curly fur',
    privateNotes: null,
    location: at('libraryWindowsill'),
    daysAgo: 8,
    reporter: 'finder'
  },
  {
    image: 'sports-equipment-01.webp',
    publicId: 'TFF-DEMO-2021',
    type: 'found',
    title: 'Orange and white volleyball with jump rope',
    category: 'other',
    color: 'orange and white',
    description:
      'Found an orange and white volleyball next to a coiled black jump rope near the sports complex. The ball is slightly deflated.',
    features: 'orange and white panels; slightly deflated; black jump rope with foam handles',
    privateNotes: null,
    location: at('sportsComplex'),
    daysAgo: 4,
    reporter: 'finder'
  },
  {
    image: 'sunglasses-01.webp',
    publicId: 'TFF-DEMO-2022',
    type: 'found',
    title: 'Tortoiseshell sunglasses',
    category: 'accessories',
    color: 'tortoiseshell brown',
    description:
      'Found a pair of tortoiseshell-patterned sunglasses with brown lenses on a table near the canteen. They have a small scratch on the left lens.',
    features: 'tortoiseshell frame; brown lenses; small scratch on the left lens',
    privateNotes: null,
    location: at('canteen'),
    daysAgo: 3,
    reporter: 'finder'
  },
  {
    image: 'tablet-01.webp',
    publicId: 'TFF-DEMO-2023',
    type: 'found',
    title: 'Tablet with grey folio stand',
    category: 'electronics',
    color: 'dark grey',
    description:
      'Found a tablet with a dark grey folio stand case in seminar hall 2 after a presentation. The screen is locked and the case has a faint coffee ring.',
    features: 'grey folio stand; faint coffee ring on the cover; dark screen',
    privateNotes: null,
    location: at('seminarHall2'),
    daysAgo: 5,
    reporter: 'finder'
  },
  {
    image: 'usb-cable-01.webp',
    publicId: 'TFF-DEMO-2024',
    type: 'found',
    title: 'Orange braided USB-C cable',
    category: 'electronics',
    color: 'orange',
    description:
      'Found an orange braided USB-C to USB-C cable tied with a black velcro strap on a desk in the computer lab. Both connectors are intact.',
    features: 'braided orange cable; black velcro strap; USB-C connectors on both ends',
    privateNotes: null,
    location: at('computerLab3'),
    daysAgo: 7,
    reporter: 'finder'
  },
  {
    image: 'water-bottle-01.webp',
    publicId: 'TFF-DEMO-2025',
    type: 'found',
    title: 'Teal insulated water bottle',
    category: 'other',
    color: 'teal',
    description:
      'Found a teal stainless-steel insulated water bottle with a black carry loop on a table near the sports ground. It is dented near the base.',
    features: 'black carry loop; small dent near the base; steel body',
    privateNotes: null,
    location: at('sportsGroundTable'),
    daysAgo: 2,
    reporter: 'finder'
  },
  {
    image: 'wireless-earbuds-02.webp',
    publicId: 'TFF-DEMO-2026',
    type: 'found',
    title: 'White wireless earbuds in charging case',
    category: 'electronics',
    color: 'white',
    description:
      'Found a white wireless earbud charging case with both earbuds inside on a desk in the classroom building. The case has light scuffs and is closed.',
    features: 'white charging case; both earbuds; light scuffs on the lid',
    privateNotes: null,
    location: at('classroomDesk'),
    daysAgo: 2,
    reporter: 'finder'
  },
  {
    image: 'backpack-02.webp',
    publicId: 'TFF-DEMO-2027',
    type: 'found',
    title: 'Charcoal grey canvas backpack',
    category: 'bag',
    color: 'charcoal grey',
    description:
      'Found a charcoal grey waxed-canvas backpack with two side pockets and a padded back panel near the canteen. It looks slightly dusty but is empty.',
    features: 'waxed canvas texture; two side pockets; padded mesh back panel',
    privateNotes: null,
    location: at('canteenSeating'),
    daysAgo: 4,
    reporter: 'finder'
  }
];

// Refreshing these lost reports produces a small, realistic set of AI-assisted
// suggestions for the demo accounts.
const demoMatchPairs = [
  { lost: 'TFL-DEMO-0001', found: 'TFF-DEMO-0002' },
  { lost: 'TFL-DEMO-1012', found: 'TFF-DEMO-2013' },
  { lost: 'TFL-DEMO-1023', found: 'TFF-DEMO-2026' },
  { lost: 'TFL-DEMO-1002', found: 'TFF-DEMO-2027' }
];

module.exports = { demoItems, demoMatchPairs, DEMO_LOCATIONS: LOCATIONS };
