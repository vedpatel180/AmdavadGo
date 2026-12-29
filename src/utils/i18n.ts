import type { Language } from '../types/transit';

export interface Translations {
  appName: string;
  sathi: string;
  tabPlan: string;
  tabLines: string;
  tabFares: string;
  tabAlerts: string;
  fromPlaceholder: string;
  toPlaceholder: string;
  fromLabel: string;
  toLabel: string;
  swapStops: string;
  scanBoard: string;
  weatherSafe: string;
  accessible: string;
  safeNight: string;
  sortFastest: string;
  sortCheapest: string;
  sortLeastWalk: string;
  recentSearches: string;
  routesFound: string;
  noRoutesFound: string;
  selectDifferentStops: string;
  cashFare: string;
  janmitraCard: string;
  transfers: string;
  direct: string;
  transfer: string;
  walk: string;
  min: string;
  departsIn: string;
  arrives: string;
  saved: string;
  saveRoute: string;
  monitorTransfer: string;
  simulateDelay: string;
  resetDelay: string;
  missedConnectionTitle: string;
  missedConnectionDesc: string;
  switchBackup: string;
  backupActive: string;
  searchLinesOrStops: string;
  all: string;
  routes: string;
  stops: string;
  upcomingArrivals: string;
  platform: string;
  firstBus: string;
  lastBus: string;
  every: string;
  acCoach: string;
  nonAc: string;
  lowFloor: string;
  fareCalculator: string;
  singleJourney: string;
  monthlyPass: string;
  daysPerWeek: string;
  tripsPerDay: string;
  riderType: string;
  general: string;
  student: string;
  senior: string;
  divyang: string;
  recommended: string;
  monthlySavings: string;
  perMonth: string;
  planDetour: string;
  activeAlerts: string;
  dismissAlert: string;
  schematic: string;
  street: string;
  fromHere: string;
  toHere: string;
  liveBus: string;
  walkTransfer: string;
  crowdLow: string;
  crowdModerate: string;
  crowdPacked: string;
  sathiTitle: string;
  sathiSubtitle: string;
  sathiPlaceholder: string;
  sathiSend: string;
  sathiListening: string;
  openInPlanner: string;
  scannerTitle: string;
  scannerSubtitle: string;
  uploadPhoto: string;
  trySampleBoard: string;
  analyzingBoard: string;
  viewStopBoard: string;
}

export const I18N: Record<Language, Translations> = {
  en: {
    appName: 'AmdavadTransit',
    sathi: 'Sathi',
    tabPlan: 'Plan',
    tabLines: 'Lines',
    tabFares: 'Fares',
    tabAlerts: 'Alerts',
    fromPlaceholder: 'Starting stop or landmark',
    toPlaceholder: 'Destination stop or landmark',
    fromLabel: 'From',
    toLabel: 'To',
    swapStops: 'Swap origin and destination',
    scanBoard: 'Scan bus stop sign',
    weatherSafe: 'Heat & Monsoon Safe',
    accessible: 'Accessible',
    safeNight: 'Safe Night 9 PM+',
    sortFastest: 'Fastest',
    sortCheapest: 'Cheapest',
    sortLeastWalk: 'Least Walk',
    recentSearches: 'Recent',
    routesFound: 'routes',
    noRoutesFound: 'No matching routes found',
    selectDifferentStops: 'Select two different stops to plan a BRTS + AMTS journey.',
    cashFare: 'Cash / QR',
    janmitraCard: 'Janmitra',
    transfers: 'transfers',
    direct: 'Direct',
    transfer: 'transfer',
    walk: 'Walk',
    min: 'min',
    departsIn: 'Departs in',
    arrives: 'Arr',
    saved: 'Saved',
    saveRoute: 'Save',
    monitorTransfer: 'Transfer monitor',
    simulateDelay: 'Simulate +6m delay',
    resetDelay: 'Clear delay',
    missedConnectionTitle: 'Risk of missed connection',
    missedConnectionDesc: 'Incoming bus is delayed. Backup route available with safer margin.',
    switchBackup: 'Switch to backup route',
    backupActive: 'Backup route active',
    searchLinesOrStops: 'Search route (1, 40, 137) or stop...',
    all: 'All',
    routes: 'Routes',
    stops: 'Stops',
    upcomingArrivals: 'Upcoming Departures',
    platform: 'Platform',
    firstBus: 'First',
    lastBus: 'Last',
    every: 'Every',
    acCoach: 'AC',
    nonAc: 'Non-AC',
    lowFloor: 'Low-floor',
    fareCalculator: 'Fare & Pass Calculator',
    singleJourney: 'Single Ride',
    monthlyPass: 'Monthly Pass',
    daysPerWeek: 'Days per week',
    tripsPerDay: 'Trips per day',
    riderType: 'Rider category',
    general: 'General',
    student: 'Student',
    senior: 'Senior',
    divyang: 'Divyang',
    recommended: 'Best Value',
    monthlySavings: 'Monthly savings vs cash',
    perMonth: '/ month',
    planDetour: 'Plan detour',
    activeAlerts: 'Service Advisories',
    dismissAlert: 'Dismiss alert banner',
    schematic: 'Schematic',
    street: 'Street',
    fromHere: 'From here',
    toHere: 'To here',
    liveBus: 'Live bus',
    walkTransfer: 'Walk',
    crowdLow: 'Low',
    crowdModerate: 'Moderate',
    crowdPacked: 'Packed',
    sathiTitle: 'Sathi',
    sathiSubtitle: 'English · ગુજરાતી · हिन्दी · Gujlish',
    sathiPlaceholder: 'Ask e.g. "Gota thi Maninagar java kyo fast route che?"',
    sathiSend: 'Ask',
    sathiListening: 'Listening...',
    openInPlanner: 'Open in planner',
    scannerTitle: 'Stop Board Scanner',
    scannerSubtitle: 'Upload a photo of any BRTS or AMTS stop signboard',
    uploadPhoto: 'Upload Stop Photo',
    trySampleBoard: 'Use Sample Signboard',
    analyzingBoard: 'Reading stop board...',
    viewStopBoard: 'Open Live Departures',
  },
  gu: {
    appName: 'AmdavadTransit',
    sathi: 'સાથી',
    tabPlan: 'રૂટ',
    tabLines: 'લાઇન',
    tabFares: 'ભાડું',
    tabAlerts: 'એલર્ટ',
    fromPlaceholder: 'શરૂઆતનું સ્ટોપ પસંદ કરો',
    toPlaceholder: 'ગંતવ્ય સ્ટોપ પસંદ કરો',
    fromLabel: 'ક્યાંથી',
    toLabel: 'ક્યાં સુધી',
    swapStops: 'સ્ટોપ અદલાબદલી કરો',
    scanBoard: 'સ્ટોપ બોર્ડ સ્કેન કરો',
    weatherSafe: 'ગરમી અને ચોમાસા સેફ',
    accessible: 'સુલભ બસ',
    safeNight: 'સુરક્ષિત રાત્રિ 9+',
    sortFastest: 'સૌથી ઝડપી',
    sortCheapest: 'સૌથી સસ્તું',
    sortLeastWalk: 'ઓછું ચાલવું',
    recentSearches: 'તાજેતરના',
    routesFound: 'રૂટ',
    noRoutesFound: 'કોઈ રૂટ મળ્યો નથી',
    selectDifferentStops: 'BRTS + AMTS મુસાફરી માટે બે અલગ સ્ટોપ પસંદ કરો.',
    cashFare: 'રોકડ / QR',
    janmitraCard: 'જનમિત્ર',
    transfers: 'બદલાવ',
    direct: 'સીધી બસ',
    transfer: 'બદલાવ',
    walk: 'ચાલો',
    min: 'મિનિટ',
    departsIn: 'ઉપડશે',
    arrives: 'પહોંચ',
    saved: 'સાચવેલ',
    saveRoute: 'સાચવો',
    monitorTransfer: 'ટ્રાન્સફર મોનિટર',
    simulateDelay: '+6 મિનિટ મોડું બતાવો',
    resetDelay: 'રીસેટ કરો',
    missedConnectionTitle: 'કનેક્શન ચૂકવાનું જોખમ',
    missedConnectionDesc: 'આવતી બસ મોડી છે. વૈકલ્પિક રૂટ ઉપલબ્ધ છે.',
    switchBackup: 'વૈકલ્પિક રૂટ લો',
    backupActive: 'વૈકલ્પિક રૂટ સક્રિય',
    searchLinesOrStops: 'રૂટ (1, 40, 137) અથવા સ્ટોપ શોધો...',
    all: 'બધા',
    routes: 'રૂટ',
    stops: 'સ્ટોપ',
    upcomingArrivals: 'આગામી બસો',
    platform: 'પ્લેટફોર્મ',
    firstBus: 'પહેલી',
    lastBus: 'છેલ્લી',
    every: 'દર',
    acCoach: 'AC',
    nonAc: 'નોન-AC',
    lowFloor: 'લો-ફ્લોર',
    fareCalculator: 'ભાડું અને પાસ ગણતરી',
    singleJourney: 'એક મુસાફરી',
    monthlyPass: 'માસિક પાસ',
    daysPerWeek: 'અઠવાડિયાના દિવસો',
    tripsPerDay: 'રોજની ટ્રીપ',
    riderType: 'પ્રવાસી પ્રકાર',
    general: 'સામાન્ય',
    student: 'વિદ્યાર્થી',
    senior: 'વરિષ્ઠ',
    divyang: 'દિવ્યાંગ',
    recommended: 'શ્રેષ્ઠ વિકલ્પ',
    monthlySavings: 'રોકડ સામે માસિક બચત',
    perMonth: '/ મહિનો',
    planDetour: 'વૈકલ્પિક રૂટ',
    activeAlerts: 'સેવા સૂચનાઓ',
    dismissAlert: 'સૂચના બંધ કરો',
    schematic: 'નકશો',
    street: 'રસ્તા',
    fromHere: 'અહીંથી',
    toHere: 'અહીં સુધી',
    liveBus: 'લાઇવ બસ',
    walkTransfer: 'ચાલો',
    crowdLow: 'ખાલી',
    crowdModerate: 'મધ્યમ',
    crowdPacked: 'ભરેલી',
    sathiTitle: 'સાથી',
    sathiSubtitle: 'English · ગુજરાતી · हिन्दी · Gujlish',
    sathiPlaceholder: 'પૂછો: "Gota thi Maninagar java kyo fast route che?"',
    sathiSend: 'પૂછો',
    sathiListening: 'સાંભળી રહ્યું છે...',
    openInPlanner: 'રૂટ પ્લાનરમાં ખોલો',
    scannerTitle: 'સ્ટોપ બોર્ડ સ્કેનર',
    scannerSubtitle: 'કોઈપણ BRTS અથવા AMTS બોર્ડનો ફોટો અપલોડ કરો',
    uploadPhoto: 'ફોટો અપલોડ કરો',
    trySampleBoard: 'સેમ્પલ બોર્ડ વાપરો',
    analyzingBoard: 'બોર્ડ વંચાઈ રહ્યું છે...',
    viewStopBoard: 'લાઇવ બસો જુઓ',
  },
  hi: {
    appName: 'AmdavadTransit',
    sathi: 'साथी',
    tabPlan: 'रूट',
    tabLines: 'लाइन',
    tabFares: 'किराया',
    tabAlerts: 'अलर्ट',
    fromPlaceholder: 'प्रारंभिक स्टॉप चुनें',
    toPlaceholder: 'गंतव्य स्टॉप चुनें',
    fromLabel: 'कहाँ से',
    toLabel: 'कहाँ तक',
    swapStops: 'स्टॉप बदलें',
    scanBoard: 'स्टॉप बोर्ड स्कैन करें',
    weatherSafe: 'गर्मी व मानसून सेफ',
    accessible: 'सुलभ बस',
    safeNight: 'सुरक्षित रात्रि 9+',
    sortFastest: 'सबसे तेज़',
    sortCheapest: 'सबसे सस्ता',
    sortLeastWalk: 'कम पैदल',
    recentSearches: 'हाल के',
    routesFound: 'रूट',
    noRoutesFound: 'कोई रूट नहीं मिला',
    selectDifferentStops: 'BRTS + AMTS यात्रा के लिए दो अलग स्टॉप चुनें।',
    cashFare: 'नकद / QR',
    janmitraCard: 'जनमित्र',
    transfers: 'बदलाव',
    direct: 'सीधी बस',
    transfer: 'बदलाव',
    walk: 'पैदल',
    min: 'मिनट',
    departsIn: 'प्रस्थान',
    arrives: 'आगमन',
    saved: 'सहेजा गया',
    saveRoute: 'सहेजें',
    monitorTransfer: 'ट्रांसफर मॉनिटर',
    simulateDelay: '+6 मिनट देरी दिखाएं',
    resetDelay: 'रीसेट करें',
    missedConnectionTitle: 'कनेक्शन छूटने का जोखिम',
    missedConnectionDesc: 'आने वाली बस देर से है। वैकल्पिक रूट उपलब्ध है।',
    switchBackup: 'बैकअप रूट चुनें',
    backupActive: 'बैकअप रूट सक्रिय',
    searchLinesOrStops: 'रूट (1, 40, 137) या स्टॉप खोजें...',
    all: 'सभी',
    routes: 'रूट',
    stops: 'स्टॉप',
    upcomingArrivals: 'आगामी प्रस्थान',
    platform: 'प्लेटफ़ॉर्म',
    firstBus: 'पहली',
    lastBus: 'आख़िरी',
    every: 'हर',
    acCoach: 'AC',
    nonAc: 'नॉन-AC',
    lowFloor: 'लो-फ़्लोर',
    fareCalculator: 'किराया और पास कैलकुलेटर',
    singleJourney: 'एक यात्रा',
    monthlyPass: 'मासिक पास',
    daysPerWeek: 'सप्ताह में दिन',
    tripsPerDay: 'दैनिक ट्रिप',
    riderType: 'यात्री श्रेणी',
    general: 'सामान्य',
    student: 'छात्र',
    senior: 'वरिष्ठ',
    divyang: 'दिव्यांग',
    recommended: 'सर्वोत्तम विकल्प',
    monthlySavings: 'नकद की तुलना में बचत',
    perMonth: '/ माह',
    planDetour: 'वैकल्पिक रूट',
    activeAlerts: 'सेवा सूचनाएं',
    dismissAlert: 'सूचना बंद करें',
    schematic: 'नक्शा',
    street: 'सड़क',
    fromHere: 'यहाँ से',
    toHere: 'यहाँ तक',
    liveBus: 'लाइव बस',
    walkTransfer: 'पैदल',
    crowdLow: 'कम',
    crowdModerate: 'मध्यम',
    crowdPacked: 'भीड़',
    sathiTitle: 'साथी',
    sathiSubtitle: 'English · ગુજરાતી · हिन्दी · Gujlish',
    sathiPlaceholder: 'पूछें: "नरोड़ा से प्रह्लादनगर 10 बजे तक कैसे पहुँचूं?"',
    sathiSend: 'पूछें',
    sathiListening: 'सुन रहे हैं...',
    openInPlanner: 'प्लानर में खोलें',
    scannerTitle: 'स्टॉप बोर्ड स्कैनर',
    scannerSubtitle: 'किसी भी BRTS या AMTS स्टॉप बोर्ड की फोटो अपलोड करें',
    uploadPhoto: 'फोटो अपलोड करें',
    trySampleBoard: 'सैंपल बोर्ड आज़माएं',
    analyzingBoard: 'बोर्ड पढ़ा जा रहा है...',
    viewStopBoard: 'लाइव प्रस्थान देखें',
  },
};
