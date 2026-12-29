import type {
  BarrierReport,
  CrowdReport,
  NextBusStoreData,
  ServiceAlert,
  Station,
  TimetableTrip,
} from '../types/nextbus';

/**
 * Ahmedabad BRTS (Janmarg) station directory + sample timetable/alerts/crowd data.
 * All timetables, delays, crowd reports, and fares are SAMPLE/SIMULATED values
 * for a college project demonstration. Not an official BRTS website.
 */
export const SAMPLE_ROUTE_CODE = '1';
export const SAMPLE_ROUTE_NAME = 'AmdavadGo BRTS Network (Sample Timetable)';

const CORE_STATIONS: Station[] = [
  {
    id: 'rto',
    order: 0,
    name: 'RTO Circle',
    nameHi: 'आर.टी.ओ. सर्कल',
    nameGu: 'આર.ટી.ઓ. સર્કલ',
    lat: 23.0604,
    lng: 72.58,
    landmark: 'Subhash Bridge Junction',
    walkFromEntranceMins: 3,
    hasRamp: true,
    hasElevator: true,
    hasStairsOnlyBridge: false,
    hasTactilePaving: true,
    hasShadedShelter: true,
    isWellLit: true,
    accessibilityNote: 'Step-free ramp + working lift from east gate.',
    lastMileAutoFare: '₹20–₹30',
    lastMileNote: 'Shared autos to Sabarmati & Ranip outside Gate 1.',
  },
  {
    id: 'ranip',
    order: 1,
    name: 'Ranip',
    nameHi: 'राणीप',
    nameGu: 'રાણીપ',
    lat: 23.0748,
    lng: 72.572,
    landmark: 'Ranip Metro / GSRTC',
    walkFromEntranceMins: 4,
    hasRamp: true,
    hasElevator: true,
    hasStairsOnlyBridge: false,
    hasTactilePaving: true,
    hasShadedShelter: true,
    isWellLit: true,
    accessibilityNote: 'Ramp access available; metro skywalk has lift.',
    lastMileAutoFare: '₹15–₹25',
    lastMileNote: '3 min walk to Ranip Metro entrance.',
  },
  {
    id: 'shivranjani',
    order: 2,
    name: 'Shivranjani',
    nameHi: 'शिवरंजनी',
    nameGu: 'શિવરંજની',
    lat: 23.0241,
    lng: 72.5322,
    landmark: '132ft Ring Road / Satellite',
    walkFromEntranceMins: 5,
    hasRamp: true,
    hasElevator: false,
    hasStairsOnlyBridge: true,
    hasTactilePaving: true,
    hasShadedShelter: true,
    isWellLit: true,
    accessibilityNote: 'Footbridge uses stairs; use street-level zebra crossing for step-free ramp.',
    lastMileAutoFare: '₹20–₹40',
    lastMileNote: 'Autos available toward Satellite & Prahladnagar.',
  },
  {
    id: 'nehrunagar',
    order: 3,
    name: 'Nehrunagar',
    nameHi: 'नेहरूनगर',
    nameGu: 'નેહરુનગર',
    lat: 23.0218,
    lng: 72.5446,
    landmark: 'Nehrunagar Circle / College Rd',
    walkFromEntranceMins: 3,
    hasRamp: true,
    hasElevator: true,
    hasStairsOnlyBridge: false,
    hasTactilePaving: true,
    hasShadedShelter: true,
    isWellLit: true,
    accessibilityNote: 'Wide level-boarding ramp; covered waiting bay.',
    lastMileAutoFare: '₹15–₹25',
    lastMileNote: 'Frequent e-rickshaws to Ambawadi & University area.',
  },
  {
    id: 'anjali',
    order: 4,
    name: 'Anjali Cross Road',
    nameHi: 'अंजलि चौराहा',
    nameGu: 'અંજલી ચાર રસ્તા',
    lat: 23.0038,
    lng: 72.56,
    landmark: 'Anjali Underpass',
    walkFromEntranceMins: 6,
    hasRamp: false,
    hasElevator: false,
    hasStairsOnlyBridge: true,
    hasTactilePaving: false,
    hasShadedShelter: true,
    isWellLit: true,
    accessibilityNote: 'West footbridge has stairs only; ramp temporarily blocked during repair (sample alert).',
    lastMileAutoFare: '₹20–₹35',
    lastMileNote: 'Auto stand near Paldi side exit; avoid underpass in heavy rain.',
  },
  {
    id: 'geeta_mandir',
    order: 5,
    name: 'Geeta Mandir',
    nameHi: 'गीता मंदिर',
    nameGu: 'ગીતા મંદિર',
    lat: 23.0124,
    lng: 72.5919,
    landmark: 'GSRTC Central Bus Port',
    walkFromEntranceMins: 4,
    hasRamp: true,
    hasElevator: true,
    hasStairsOnlyBridge: false,
    hasTactilePaving: true,
    hasShadedShelter: true,
    isWellLit: true,
    accessibilityNote: 'Fully accessible hub with lift and level platform doors.',
    lastMileAutoFare: '₹15–₹30',
    lastMileNote: 'Direct covered walk to GSRTC intercity bus bays.',
  },
  {
    id: 'kankaria',
    order: 6,
    name: 'Kankaria Lake',
    nameHi: 'कांकरिया तालाब',
    nameGu: 'કાંકરિયા તળાવ',
    lat: 23.0063,
    lng: 72.6012,
    landmark: 'Gate 1 / Zoo Road',
    walkFromEntranceMins: 3,
    hasRamp: true,
    hasElevator: false,
    hasStairsOnlyBridge: false,
    hasTactilePaving: true,
    hasShadedShelter: true,
    isWellLit: true,
    accessibilityNote: 'Gentle street-level ramp directly beside signal.',
    lastMileAutoFare: '₹10–₹20',
    lastMileNote: '3 min walk to Kankaria Lakefront Gate 1.',
  },
  {
    id: 'maninagar',
    order: 7,
    name: 'Maninagar',
    nameHi: 'मणिनगर',
    nameGu: 'મણિનગર',
    lat: 22.9963,
    lng: 72.6033,
    landmark: 'Maninagar Railway Station',
    walkFromEntranceMins: 3,
    hasRamp: true,
    hasElevator: true,
    hasStairsOnlyBridge: false,
    hasTactilePaving: true,
    hasShadedShelter: true,
    isWellLit: true,
    accessibilityNote: 'Full wheelchair ramp, wide doors, and tactile floor tiles.',
    lastMileAutoFare: '₹15–₹25',
    lastMileNote: 'Shared autos to CTM & Isanpur outside railway exit.',
  },
];

type ExtraStationTuple = [
  id: string,
  name: string,
  nameHi: string,
  nameGu: string,
  lat: number,
  lng: number,
  landmark: string,
  walkMins?: number,
  hasRamp?: boolean,
  hasElevator?: boolean,
];

const EXTRA_STATION_DATA: ExtraStationTuple[] = [
  // North / Chandkheda / Motera / Sabarmati Corridor
  ['chandkheda_gam', 'Chandkheda Gam', 'चांदखेड़ा गांव', 'ચાંદખેડા ગામ', 23.1128, 72.5877, 'Chandkheda Terminal', 3, true, true],
  ['zundal_circle', 'Zundal Circle', 'जुंडाल सर्कल', 'ઝુંડાલ સર્કલ', 23.1243, 72.5913, 'SP Ring Road North', 4, true, false],
  ['visat_gandhinagar', 'Visat Gandhinagar Jn', 'विसत गांधीनगर जं.', 'વિસત ગાંધીનગર જં.', 23.1011, 72.5855, 'Visat Cross Road', 3, true, false],
  ['ongc_avani', 'ONGC Avani Bhavan', 'ओएनजीसी अवनि भवन', 'ઓએનજીસી અવની ભવન', 23.0913, 72.5879, 'ONGC Campus', 3, true, false],
  ['motera_cross_road', 'Motera Cross Road', 'मोटेरा चौराहा', 'મોટેરા ચાર રસ્તા', 23.0956, 72.5973, 'Narendra Modi Stadium Rd', 4, true, true],
  ['sabarmati_police', 'Sabarmati Police Station', 'साबरमती पुलिस स्टेशन', 'સાબરમતી પોલીસ સ્ટેશન', 23.0815, 72.5881, 'Sabarmati Ashram North', 3, true, false],
  ['sabarmati_railway', 'Sabarmati Railway Station', 'साबरमती रेलवे स्टेशन', 'સાબરમતી રેલ્વે સ્ટેશન', 23.0772, 72.5892, 'Sabarmati Jn West', 4, true, true],
  ['power_house', 'Power House', 'पावर हाउस', 'પાવર હાઉસ', 23.0736, 72.5911, 'Torrent Power Sabarmati', 3, true, false],
  ['d_cabin', 'D-Cabin', 'डी-केबिन', 'ડી-કેબિન', 23.0801, 72.5844, 'Sabarmati D-Cabin Rd', 3, true, false],
  ['gandhi_ashram', 'Gandhi Ashram', 'गांधी आश्रम', 'ગાંધી આશ્રમ', 23.0608, 72.5809, 'Sabarmati Ashram Entrance', 2, true, false],
  ['subhash_bridge', 'Subhash Bridge', 'सुभाष ब्रिज', 'સુભાષ બ્રિજ', 23.0659, 72.5831, 'Sabarmati River Crossing', 3, true, false],
  ['vadaj', 'Vadaj', 'वाडज', 'વાડજ', 23.0558, 72.5702, 'Vadaj Circle / Ashram Rd', 3, true, false],
  ['nava_vadaj', 'Nava Vadaj', 'नवा वाडज', 'નવા વાડજ', 23.0616, 72.5648, '132ft Ring Road North', 4, true, false],
  ['akhbarnagar', 'Akhbarnagar', 'अखबरनगर', 'અખબારનગર', 23.0642, 72.5594, 'Akhbarnagar Underpass', 4, true, true],
  ['pragatinagar', 'Pragatinagar', 'प्रगतिनगर', 'પ્રગતિનગર', 23.0574, 72.5515, 'Pragatinagar Cross Rd', 3, true, false],
  ['shastrinagar', 'Shastrinagar', 'शास्त्रीनगर', 'શાસ્ત્રીનગર', 23.0551, 72.5453, 'Ankur / Shastrinagar', 3, true, false],
  ['jaymangal', 'Jaymangal', 'जयमंगल', 'જયમંગળ', 23.0537, 72.5396, 'Naranpura / Sola Rd', 3, true, false],
  ['parasnagar', 'Parasnagar', 'पारसनगर', 'પારસનગર', 23.0522, 72.5349, 'Naranpura West', 3, true, false],
  ['bhavsar_hostel', 'Bhavsar Hostel', 'भावसर हॉस्टल', 'ભાવસાર હોસ્ટેલ', 23.0572, 72.5608, 'Nava Vadaj Link', 3, true, false],

  // Sola / Science City / Gota / GIFT City Corridor
  ['gota', 'Gota Cross Road', 'गोता चौराहा', 'ગોતા ચાર રસ્તા', 23.0989, 72.5290, 'SG Highway North (AMTS 52/77/501)', 3, true, false],
  ['gift_city', 'GIFT City Gate', 'गिफ्ट सिटी गेट', 'ગિફ્ટ સિટી ગેટ', 23.1640, 72.6838, 'SP Ring Rd / GIFT City (AMTS 66)', 4, true, true],
  ['science_city', 'Science City', 'साइंस सिटी', 'સાયન્સ સિટી', 23.0772, 72.5015, 'Gujarat Science City (AMTS 40/52/151)', 4, true, false],
  ['thaltej_gam', 'Thaltej Gam Metro', 'थलतेज गांव मेट्रो', 'થલતેજ ગામ મેટ્રો', 23.0504, 72.5025, 'Ahmedabad Metro Blue Line West', 3, true, true],
  ['old_high_court', 'Old High Court Metro', 'ओल्ड हाई कोर्ट मेट्रो', 'ઓલ્ડ હાઈ કોર્ટ મેટ્રો', 23.0355, 72.5702, 'Metro Red & Blue Interchange / Ashram Rd', 3, true, true],
  ['apparel_park', 'Apparel Park Metro', 'अपेरेल पार्क मेट्रो', 'એપેરલ પાર્ક મેટ્રો', 23.0235, 72.6122, 'Ahmedabad Metro Blue Line East', 3, true, true],
  ['sola_bhagwat', 'Sola Bhagwat', 'सोला भागवत', 'સોલા ભાગવત', 23.0768, 72.5231, 'Sola SG Highway', 4, true, false],
  ['science_city_approach', 'Science City Approach', 'साइंस सिटी एप्रोच', 'સાયન્સ સિટી એપ્રોચ', 23.0706, 72.5179, 'Science City Circle', 4, true, false],
  ['sola_bridge', 'Sola Cross Road', 'सोला क्रॉस रोड', 'સોલા ક્રોસ રોડ', 23.0619, 72.5305, 'Sola Flyover Junction', 4, true, false],
  ['sattadhar', 'Sattadhar', 'सत्ताधार', 'સત્તાધાર', 23.0589, 72.5269, 'Sattadhar Cross Rd', 3, true, false],
  ['bhuyangdev', 'Bhuyangdev', 'भुयंगदेव', 'ભુયંગદેવ', 23.0566, 72.5335, 'Ghatlodiya / 132ft Rd', 3, true, false],
  ['memnagar', 'Memnagar', 'मेमनगर', 'મેમનગર', 23.0468, 72.5342, 'Memnagar Fire Station', 3, true, true],
  ['aec', 'AEC Cross Road', 'एईसी चौराहा', 'એઇસી ચાર રસ્તા', 23.0488, 72.5396, 'Torrent Power AEC', 3, true, false],
  ['helmet_circle', 'Helmet Circle', 'हेलमेट सर्कल', 'હેલ્મેટ સર્કલ', 23.0422, 72.5364, 'Drive-in / 132ft Ring Rd', 3, true, false],
  ['andhjan_mandal', 'Andhjan Mandal', 'अंधजन मंडल', 'અંધજન મંડળ', 23.0358, 72.5346, 'IIM Road Junction', 3, true, true],
  ['university', 'Gujarat University', 'गुजरात यूनिवर्सिटी', 'ગુજરાત યુનિવર્સિટી', 23.0369, 72.5463, 'University Campus Gate', 3, true, true],
  ['ld_engineering', 'L.D. Engineering', 'एल.डी. इंजीनियरिंग', 'એલ.ડી. એન્જિનિયરિંગ', 23.0338, 72.5466, 'LDCE Main Gate', 3, true, false],
  ['panjrapole', 'Panjrapole Cross Road', 'पांजरापोल चौराहा', 'પાંજરાપોળ ચાર રસ્તા', 23.0294, 72.5453, 'Panjrapole / IIM-A', 3, true, false],
  ['himmatlal_park', 'Himmatlal Park', 'हिम्मतलाल पार्क', 'હિંમતલાલ પાર્ક', 23.0285, 72.5356, 'Ambawadi / Vastrapur', 3, true, false],

  // S.G. Highway / Satellite / Bopal / South Bopal Corridor
  ['jhansi_rani', 'Jhansi ki Rani', 'झांसी की रानी', 'ઝાંસીની રાણી', 23.0233, 72.5394, 'Satellite / Nehrunagar Rd', 3, true, false],
  ['jodhpur_cross', 'Jodhpur Cross Road', 'जोधपुर चौराहा', 'જોધપુર ચાર રસ્તા', 23.0268, 72.5262, 'Satellite Road', 3, true, false],
  ['star_bazaar', 'Star Bazaar', 'स्टार बाजार', 'સ્ટાર બજાર', 23.0273, 72.5194, 'Jodhpur Gam Rd', 3, true, false],
  ['isro', 'ISRO Colony', 'इसरो कॉलोनी', 'ઇસરો કોલોની', 23.0278, 72.5131, 'SAC-ISRO Main Gate', 3, true, false],
  ['ramdev_nagar', 'Ramdev Nagar', 'रामदेव नगर', 'રામદેવ નગર', 23.0275, 72.5076, 'SG Highway Service Rd', 4, true, false],
  ['iskcon', 'ISKCON Cross Road', 'इस्कॉन चौराहा', 'ઇસ્કોન ચાર રસ્તા', 23.0274, 72.5072, 'ISKCON Mega Mall / SG Hwy', 4, true, true],
  ['prahladnagar', 'Prahlad Nagar', 'प्रहलाद नगर', 'પ્રહલાદ નગર', 23.0124, 72.5094, 'Corporate Road / SG Hwy', 4, true, false],
  ['bopal_approach', 'Bopal Approach', 'बोपल एप्रोच', 'બોપલ એપ્રોચ', 23.0298, 72.4792, 'SP Ring Rd West', 4, true, false],
  ['vakil_saheb', 'Vakil Saheb Bridge', 'वकील साहब ब्रिज', 'વકીલ સાહેબ બ્રિજ', 23.0291, 72.4875, 'Ambli-Bopal Rd', 4, true, false],
  ['ghuma_gam', 'Ghuma Gam', 'घुमा गांव', 'ઘુમા ગામ', 23.0315, 72.4488, 'Ghuma Terminal West', 3, true, false],
  ['south_bopal', 'South Bopal Terminus', 'साउथ बोपल टर्मिनस', 'સાઉથ બોપલ ટર્મિનસ', 23.0174, 72.4673, 'SOBO Center / Bopal', 3, true, true],

  // West Central / Paldi / Vasna / Ashram Rd / C.G. Rd
  ['law_garden', 'Law Garden', 'लॉ गार्डन', 'લૉ ગાર્ડન', 23.0265, 72.5597, 'C.G. Road / Law Garden', 3, true, false],
  ['m_j_library', 'M.J. Library', 'एम.जे. लाइब्रेरी', 'એમ.જે. લાઈબ્રેરી', 23.0221, 72.5679, 'Town Hall / Ashram Rd', 3, true, false],
  ['vs_hospital', 'VS Hospital', 'वीएस हॉस्पिटल', 'વીએસ હોસ્પિટલ', 23.0191, 72.5701, 'Ellisbridge Hospital', 3, true, true],
  ['ellis_bridge', 'Ellis Bridge', 'एलिस ब्रिज', 'એલિસ બ્રિજ', 23.0218, 72.5718, 'Ashram Rd Crossing', 3, true, false],
  ['paldi', 'Paldi', 'पालडी', 'પાલડી', 23.0138, 72.5656, 'Paldi Cross Road', 3, true, true],
  ['dharnidhar', 'Dharnidhar', 'धरणीधर', 'ધરણીધર', 23.0145, 72.5553, 'Dharnidhar Derasar', 3, true, false],
  ['manekbaug', 'Manekbaug', 'माणेकबाग', 'માણેકબાગ', 23.0196, 72.5499, 'Ambawadi / Manekbaug', 3, true, false],
  ['vasna', 'Vasna', 'वासना', 'વાસણા', 22.9993, 72.5491, 'Vasna Terminal / Barrage Rd', 3, true, false],
  ['chandra_nagar', 'Chandra Nagar', 'चंद्रनगर', 'ચંદ્રનગર', 23.0059, 72.5558, 'Paldi–Vasna Link', 3, true, false],
  ['juhapura', 'Juhapura', 'जुहापुरा', 'જુહાપુરા', 22.9998, 72.5299, 'Sarkhej Rd / Juhapura', 4, true, false],
  ['sarkhej_cross', 'Sarkhej Cross Road', 'सरखेज चौराहा', 'સરખેજ ચાર રસ્તા', 22.9877, 72.5015, 'Sarkhej Highway Jn', 4, true, false],

  // Central / Old City / Kalupur / Riverfront East
  ['dudheshwar', 'Dudheshwar', 'दूधेश्वर', 'દૂધેશ્વર', 23.0472, 72.5877, 'Dudheshwar Water Works', 3, true, false],
  ['delhi_darwaja', 'Delhi Darwaja', 'दिल्ली दरवाजा', 'દિલ્હી દરવાજા', 23.0383, 72.5867, 'Old City North Gate', 3, true, false],
  ['premdarwaja', 'Prem Darwaja', 'प्रेम दरवाजा', 'પ્રેમ દરવાજા', 23.0324, 72.5964, 'Kalupur Link Road', 3, true, false],
  ['kalupur_rly', 'Kalupur Railway Station', 'कालूपुर रेलवे स्टेशन', 'કાલુપુર રેલ્વે સ્ટેશન', 23.0268, 72.6012, 'Ahmedabad Junction Main', 4, true, true],
  ['sarangpur', 'Sarangpur', 'सारंगपुर', 'સારંગપુર', 23.0195, 72.5983, 'Sarangpur Darwaja', 3, true, false],
  ['raipur_darwaja', 'Raipur Darwaja', 'रायपुर दरवाजा', 'રાયપુર દરવાજા', 23.0169, 72.5919, 'Kankaria West / Raipur', 3, true, false],
  ['astodia', 'Astodia Darwaja', 'आस्टोडिया दरवाजा', 'આસ્ટોડિયા દરવાજા', 23.0176, 72.5861, 'Old City / Astodia Rd', 3, true, false],
  ['danapith', 'Danapith', 'दाणापीठ', 'દાણાપીઠ', 23.0194, 72.5819, 'AMC Head Office', 3, true, false],
  ['jamalpur', 'Jamalpur Cross Road', 'जमालपुर चौराहा', 'જમાલપુર ચાર રસ્તા', 23.0148, 72.5784, 'Jamalpur APMC / Flower Mkt', 3, true, false],

  // East / Naroda / Memco / Bapunagar / Odhav / Vastral / CTM
  ['naroda_gam', 'Naroda Gam', 'नरोदा गांव', 'નરોડા ગામ', 23.0764, 72.6606, 'Naroda Terminal East', 4, true, true],
  ['naroda_st', 'Naroda ST Workshop', 'नरोदा एसटी वर्कशॉप', 'નરોડા એસટી વર્કશોપ', 23.0691, 72.6489, 'Naroda Main Highway', 4, true, false],
  ['krishnanagar', 'Krishnanagar', 'कृष्णनगर', 'કૃષ્ણનગર', 23.0588, 72.6416, 'Krishnanagar Cross Rd', 3, true, false],
  ['memco', 'Memco Cross Road', 'मेमको चौराहा', 'મેમકો ચાર રસ્તા', 23.0504, 72.6251, 'Naroda Rd / Memco', 3, true, false],
  ['thakkarbapa', 'Thakkarbapanagar', 'ठक्करबापानगर', 'ઠક્કરબાપાનગર', 23.0445, 72.6448, 'NH-8 East Ring', 4, true, false],
  ['bapunagar', 'Bapunagar Approach', 'बापूनगर एप्रोच', 'બાપુનગર એપ્રોચ', 23.0389, 72.6333, 'Lalbhadur Shastri Stadium', 3, true, false],
  ['soni_ni_chal', 'Soni ni Chal', 'सोनी नी चाल', 'સોનીની ચાલ', 23.0209, 72.6391, 'Odhav–Rakhial Junction', 3, true, true],
  ['rakhial', 'Rakhial Cross Road', 'रखियाल चौराहा', 'રખિયાલ ચાર રસ્તા', 23.0211, 72.6203, 'Rakhial GIDC', 3, true, false],
  ['gomtipur', 'Gomtipur', 'गोमतीपुर', 'ગોમતીપુર', 23.0208, 72.6098, 'Gomtipur Darwaja', 3, true, false],
  ['ajid_mill', 'Ajit Mill', 'अजीत मिल', 'અજીત મિલ', 23.0169, 72.6327, 'Rakhial–CTM Corridor', 3, true, false],
  ['odhav_talav', 'Odhav Talav', 'ओधव तालाब', 'ઓઢવ તળાવ', 23.0188, 72.6591, 'Odhav Central', 3, true, false],
  ['odhav_ring', 'Odhav Ring Road', 'ओधव रिंग रोड', 'ઓઢવ રિંગ રોડ', 23.0226, 72.6712, 'SP Ring Road East', 4, true, false],
  ['rabari_colony', 'Rabari Colony', 'रबारी कॉलोनी', 'રબારી કોલોની', 23.0056, 72.6324, 'Amraiwadi / CTM', 3, true, false],
  ['vastral_gam', 'Vastral Gam', 'वस्त्राल गांव', 'વસ્ત્રાલ ગામ', 23.0029, 72.6717, 'Vastral Terminal / Metro', 4, true, true],
  ['ctm_cross', 'CTM Cross Road', 'सीटीएम चौराहा', 'સીટીએમ ચાર રસ્તા', 22.9927, 72.6285, 'Expressway / CTM Hub', 4, true, true],
  ['expressway_jn', 'Expressway Junction', 'एक्सप्रेसवे जंक्शन', 'એક્સપ્રેસવે જંક્શન', 22.9896, 72.6348, 'NE-1 Ahmedabad–Vadodara', 4, true, false],

  // South / Isanpur / Ghodasar / Vatva / Narol / Dani Limda / Shah Alam
  ['ram_rajya_nagar', 'Ram Rajya Nagar', 'रामराज्य नगर', 'રામરાજ્ય નગર', 22.9937, 72.6156, 'Maninagar East Link', 3, true, false],
  ['ghodasar', 'Ghodasar', 'घोडासर', 'ઘોડાસર', 22.9762, 72.6122, 'Ghodasar Cross Rd', 3, true, false],
  ['jashodanagar', 'Jashodanagar', 'जसोदानगर', 'જશોદાનગર', 22.9815, 72.6251, 'Jashodanagar Cross Rd', 3, true, false],
  ['isanpur', 'Isanpur', 'इसनपुर', 'ઇસનપુર', 22.9746, 72.5968, 'Isanpur Cross Road', 3, true, false],
  ['vatva_gidc', 'Vatva GIDC', 'वटवा जीआईडीसी', 'વટવા જીઆઇડીસી', 22.9612, 72.6309, 'Vatva Industrial Area', 4, true, false],
  ['narol', 'Narol Circle', 'नारोल सर्कल', 'નારોલ સર્કલ', 22.9679, 72.5877, 'Narol–Isanpur Hub', 4, true, true],
  ['dani_limda', 'Dani Limda', 'दाणीलीमडा', 'દાણીલીમડા', 22.9925, 72.5835, 'Dani Limda Cross Rd', 3, true, true],
  ['shah_alam', 'Shah Alam', 'शाह आलम', 'શાહ આલમ', 22.9949, 72.5934, 'Shah Alam Gate', 3, true, false],
  ['chhipa_society', 'Chhipa Society', 'छीपा सोसायटी', 'છીપા સોસાયટી', 22.9931, 72.5878, 'Dani Limda East', 3, true, false],
  ['behram_pura', 'Behrampura', 'बहेरामपुरा', 'બહેરામપુરા', 22.9983, 72.5762, 'Calico / Behrampura', 3, true, false],
  ['khadia_bhool', 'Khadia Char Rasta', 'खाडिया चार रस्ता', 'ખાડિયા ચાર રસ્તા', 23.0211, 72.5935, 'Khadia / Old City', 3, true, false],
  ['navrangpura', 'Navrangpura', 'नवरंगपुरा', 'નવરંગપુરા', 23.0359, 72.5649, 'Navrangpura Cross Rd', 3, true, false],
  ['income_tax', 'Income Tax Circle', 'इनकम टैक्स सर्कल', 'ઇન્કમ ટેક્સ સર્કલ', 23.0402, 72.5699, 'Ashram Rd / IT Flyover', 3, true, true],
  ['usmanpura', 'Usmanpura', 'उस्मानपुरा', 'ઉસ્માનપુરા', 23.0488, 72.5701, 'Usmanpura Cross Rd', 3, true, false],
  ['airport_circle', 'Airport Circle', 'एयरपोर्ट सर्कल', 'એરપોર્ટ સર્કલ', 23.0631, 72.6263, 'SVPI Airport Approach', 4, true, true],
  ['hansol', 'Hansol', 'हांसोल', 'હાંસોલ', 23.0691, 72.6177, 'Airport–Indira Bridge Rd', 3, true, false],
  ['indira_bridge', 'Indira Bridge', 'इंदिरा ब्रिज', 'ઇન્દિરા બ્રિજ', 23.0764, 72.6122, 'Sabarmati North Link', 4, true, false],
];

const EXTRA_STATIONS: Station[] = EXTRA_STATION_DATA.map(
  ([id, name, nameHi, nameGu, lat, lng, landmark, walkMins = 3, hasRamp = true, hasElevator = false], idx) => ({
    id,
    order: CORE_STATIONS.length + idx,
    name,
    nameHi,
    nameGu,
    lat,
    lng,
    landmark,
    walkFromEntranceMins: walkMins,
    hasRamp,
    hasElevator,
    hasStairsOnlyBridge: !hasRamp,
    hasTactilePaving: true,
    hasShadedShelter: true,
    isWellLit: true,
    accessibilityNote: hasElevator
      ? 'Step-free ramp access and elevator available (sample profile).'
      : hasRamp
        ? 'Street-level ramp access available beside main signal (sample profile).'
        : 'Footbridge access uses stairs; check nearest step-free interchange.',
    lastMileAutoFare: '₹15–₹35',
    lastMileNote: `Auto & feeder connections available outside ${name} exit.`,
  }),
);

export const STATIONS: Station[] = [...CORE_STATIONS, ...EXTRA_STATIONS];

export const CORE_ROUTE_STATION_IDS = new Set(CORE_STATIONS.map((s) => s.id));

export const STATION_MAP: Record<string, Station> = Object.fromEntries(
  STATIONS.map((s) => [s.id, s]),
);

/** Travel minutes between consecutive stops along Core BRTS Route 1 (indices 0..7) */
export const SEGMENT_MINUTES: number[] = [
  5, // rto <-> ranip
  12, // ranip <-> shivranjani
  4, // shivranjani <-> nehrunagar
  6, // nehrunagar <-> anjali
  8, // anjali <-> geeta_mandir
  4, // geeta_mandir <-> kankaria
  4, // kankaria <-> maninagar
];

export function getStationName(station: Station, lang: 'en' | 'hi' | 'gu'): string {
  if (lang === 'hi') return station.nameHi;
  if (lang === 'gu') return station.nameGu;
  return station.name;
}

/** Generate clean sample timetable covering 07:30 to 22:15 in both directions */
function buildSampleTimetable(): TimetableTrip[] {
  const trips: TimetableTrip[] = [];
  const morningTimes = [
    '07:30', '07:45', '08:00', '08:12', '08:25', '08:38', '08:50', '09:02',
    '09:15', '09:28', '09:42', '10:00', '10:20', '10:45', '11:15', '11:45',
    '12:15', '12:45', '13:15', '13:45', '14:15', '14:45', '15:15', '15:45',
    '16:15', '16:40', '17:00', '17:20', '17:40', '18:00', '18:20', '18:45',
    '19:15', '19:45', '20:15', '20:45', '21:15', '21:45', '22:15',
  ];

  morningTimes.forEach((time, idx) => {
    const isExpress = idx % 4 === 1;
    const delayMins = idx % 5 === 2 ? 4 : idx === 6 ? 6 : 0;
    trips.push({
      id: `south_${idx + 1}`,
      routeCode: isExpress ? '1E' : '1',
      label: isExpress ? 'Express AC' : 'Regular AC',
      direction: 'south',
      startTime: time,
      delayMins,
      isAC: true,
      isLowFloor: true,
      isExpress,
      active: true,
    });
    trips.push({
      id: `north_${idx + 1}`,
      routeCode: isExpress ? '1E' : '1',
      label: isExpress ? 'Express AC' : 'Regular AC',
      direction: 'north',
      startTime: time,
      delayMins: idx % 6 === 3 ? 5 : 0,
      isAC: idx % 5 !== 4,
      isLowFloor: true,
      isExpress,
      active: true,
    });
  });

  return trips;
}

const SAMPLE_ALERTS: ServiceAlert[] = [
  {
    id: 'al_anjali_ramp',
    severity: 'warning',
    title: 'Ramp repair at Anjali Cross Road (Sample)',
    message: 'West ramp is partially blocked for surface repair. Wheelchair riders should use Nehrunagar or Geeta Mandir stations.',
    stationId: 'anjali',
    createdAt: new Date(Date.now() - 45 * 60_000).toISOString(),
  },
  {
    id: 'al_peak_crowd',
    severity: 'info',
    title: 'College rush 8:30–10:00 AM (Sample)',
    message: 'Higher boarding demand expected near Nehrunagar and Shivranjani. Allow 10 extra minutes for exams.',
    stationId: 'nehrunagar',
    createdAt: new Date(Date.now() - 120 * 60_000).toISOString(),
  },
];

const SAMPLE_CROWD_REPORTS: CrowdReport[] = [
  { id: 'cr1', stationId: 'nehrunagar', hourOfDay: 9, outcome: 'left_behind', createdAt: '2026-12-28T03:30:00.000Z' },
  { id: 'cr2', stationId: 'nehrunagar', hourOfDay: 9, outcome: 'left_behind', createdAt: '2026-12-28T03:35:00.000Z' },
  { id: 'cr3', stationId: 'nehrunagar', hourOfDay: 9, outcome: 'left_behind', createdAt: '2026-12-28T03:40:00.000Z' },
  { id: 'cr4', stationId: 'nehrunagar', hourOfDay: 9, outcome: 'standing', createdAt: '2026-12-28T03:42:00.000Z' },
  { id: 'cr5', stationId: 'nehrunagar', hourOfDay: 9, outcome: 'standing', createdAt: '2026-12-28T03:48:00.000Z' },
  { id: 'cr6', stationId: 'nehrunagar', hourOfDay: 9, outcome: 'easy', createdAt: '2026-12-28T03:50:00.000Z' },

  { id: 'cr7', stationId: 'shivranjani', hourOfDay: 9, outcome: 'left_behind', createdAt: '2026-12-28T03:31:00.000Z' },
  { id: 'cr8', stationId: 'shivranjani', hourOfDay: 9, outcome: 'left_behind', createdAt: '2026-12-28T03:36:00.000Z' },
  { id: 'cr9', stationId: 'shivranjani', hourOfDay: 9, outcome: 'standing', createdAt: '2026-12-28T03:41:00.000Z' },
  { id: 'cr10', stationId: 'shivranjani', hourOfDay: 9, outcome: 'easy', createdAt: '2026-12-28T03:46:00.000Z' },
  { id: 'cr11', stationId: 'shivranjani', hourOfDay: 9, outcome: 'easy', createdAt: '2026-12-28T03:52:00.000Z' },

  { id: 'cr12', stationId: 'rto', hourOfDay: 9, outcome: 'left_behind', createdAt: '2026-12-28T03:33:00.000Z' },
  { id: 'cr13', stationId: 'rto', hourOfDay: 9, outcome: 'standing', createdAt: '2026-12-28T03:39:00.000Z' },
  { id: 'cr14', stationId: 'rto', hourOfDay: 9, outcome: 'easy', createdAt: '2026-12-28T03:45:00.000Z' },
  { id: 'cr15', stationId: 'rto', hourOfDay: 9, outcome: 'easy', createdAt: '2026-12-28T03:51:00.000Z' },

  { id: 'cr16', stationId: 'geeta_mandir', hourOfDay: 9, outcome: 'easy', createdAt: '2026-12-28T03:34:00.000Z' },
  { id: 'cr17', stationId: 'geeta_mandir', hourOfDay: 9, outcome: 'easy', createdAt: '2026-12-28T03:38:00.000Z' },
  { id: 'cr18', stationId: 'geeta_mandir', hourOfDay: 9, outcome: 'standing', createdAt: '2026-12-28T03:43:00.000Z' },
  { id: 'cr19', stationId: 'geeta_mandir', hourOfDay: 9, outcome: 'easy', createdAt: '2026-12-28T03:49:00.000Z' },

  { id: 'cr20', stationId: 'nehrunagar', hourOfDay: 18, outcome: 'left_behind', createdAt: '2026-12-28T12:30:00.000Z' },
  { id: 'cr21', stationId: 'nehrunagar', hourOfDay: 18, outcome: 'left_behind', createdAt: '2026-12-28T12:35:00.000Z' },
  { id: 'cr22', stationId: 'nehrunagar', hourOfDay: 18, outcome: 'standing', createdAt: '2026-12-28T12:40:00.000Z' },

  // Deliberately only 1 report for Anjali so UI demonstrates "Not enough data"
  { id: 'cr23', stationId: 'anjali', hourOfDay: 9, outcome: 'standing', createdAt: '2026-12-28T03:44:00.000Z' },
];

const SAMPLE_BARRIER_REPORTS: BarrierReport[] = [
  {
    id: 'br_sample_1',
    stationId: 'anjali',
    category: 'broken_ramp',
    severity: 'high',
    title: 'Cracked concrete curb at west ramp (Sample)',
    description: 'Wheelchair approach slope has loose tiles near the ticket gate making entry difficult.',
    suggestedAction: 'Patch concrete edge and place temporary metal ramp plate.',
    hasPhoto: false,
    createdAt: new Date(Date.now() - 6 * 3600_000).toISOString(),
    status: 'acknowledged',
  },
];

export function createInitialSeedStore(): NextBusStoreData {
  return {
    routeName: SAMPLE_ROUTE_NAME,
    isSampleData: true,
    timetable: buildSampleTimetable(),
    alerts: SAMPLE_ALERTS,
    crowdReports: SAMPLE_CROWD_REPORTS,
    barrierReports: SAMPLE_BARRIER_REPORTS,
    updatedAt: new Date().toISOString(),
  };
}
