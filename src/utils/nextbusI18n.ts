import type { Lang } from '../types/nextbus';

export interface NextBusStrings {
  brand: string;
  unofficialBanner: string;
  navPlan: string;
  navStations: string;
  navCard: string;
  navReport: string;
  navAdmin: string;
  homeTitle: string;
  homeSub: string;
  from: string;
  to: string;
  arriveBy: string;
  findBuses: string;
  askTitle: string;
  askPlaceholder: string;
  askButton: string;
  voiceButton: string;
  comfortLabel: string;
  lessWalking: string;
  noStairs: string;
  preferAC: string;
  preferSeats: string;
  leaveBy: string;
  riskSafe: string;
  riskTight: string;
  riskLate: string;
  spareLabel: string;
  lateByLabel: string;
  fareLabel: string;
  explainRisk: string;
  leftBehindTitle: string;
  crowdVeryLow: string;
  crowdLight: string;
  crowdSeatsLikely: string;
  crowdModerateEst: string;
  hideExplanation: string;
  stationsTitle: string;
  nextBuses: string;
  accessibility: string;
  lastMile: string;
  didYouBoard: string;
  reportEasy: string;
  reportStanding: string;
  reportLeftBehind: string;
  cardTitle: string;
  cardSubtitle: string;
  balance: string;
  tapIn: string;
  tapOut: string;
  topUp50: string;
  topUp100: string;
  reportTitle: string;
  reportSubtitle: string;
  privacyNoFaces: string;
  uploadPhoto: string;
  sampleBarrierBtn: string;
  draftWithAI: string;
  confirmSubmit: string;
  adminTitle: string;
}

export const NB_I18N: Record<Lang, NextBusStrings> = {
  en: {
    brand: 'AmdavadGo',
    unofficialBanner: 'Sample data · Simulated & predicted values · Not an official BRTS website',
    navPlan: 'Plan',
    navStations: 'Stations',
    navCard: 'Card',
    navReport: 'Report',
    navAdmin: 'Admin',
    homeTitle: 'Which route should I take?',
    homeSub: 'Ahmedabad BRTS, AMTS, Metro & Walking · Sample timetable',
    from: 'From station',
    to: 'To station',
    arriveBy: 'Arrive by',
    findBuses: 'Show bus options',
    askTitle: 'Ask in your own words',
    askPlaceholder: 'e.g. "Exam at Nehrunagar at 10 AM"',
    askButton: 'Understand',
    voiceButton: 'Speak',
    comfortLabel: 'Comfort preferences',
    lessWalking: 'Less walking',
    noStairs: 'No stairs / ramp',
    preferAC: 'AC only',
    preferSeats: 'Less crowded',
    leaveBy: 'Leave by',
    riskSafe: 'Safe',
    riskTight: 'Tight',
    riskLate: 'Likely late',
    spareLabel: 'spare',
    lateByLabel: 'late',
    fareLabel: 'Fare',
    explainRisk: 'Explain my risk',
    leftBehindTitle: 'Left-Behind Forecast',
    crowdVeryLow: 'Very low · Easy boarding',
    crowdLight: 'Light crowd (est.)',
    crowdSeatsLikely: 'Seats likely (est.)',
    crowdModerateEst: 'Moderate (est.)',
    hideExplanation: 'Hide explanation',
    stationsTitle: 'Station Guide',
    nextBuses: 'Next scheduled buses (sample)',
    accessibility: 'Accessibility',
    lastMile: 'Last-mile help',
    didYouBoard: 'Help predict crowding: did you get on?',
    reportEasy: 'Got on easily',
    reportStanding: 'Standing room',
    reportLeftBehind: 'Left behind (full)',
    cardTitle: 'RFID Card Demo',
    cardSubtitle: 'Simulated balance & tap-in/tap-out · No real card number stored',
    balance: 'Demo balance',
    tapIn: 'Simulate Tap In',
    tapOut: 'Simulate Tap Out',
    topUp50: '+₹50 demo top-up',
    topUp100: '+₹100 demo top-up',
    reportTitle: 'Photo Barrier Report',
    reportSubtitle: 'Report broken ramps, blocked paths, or station issues',
    privacyNoFaces: 'Privacy: Do not photograph faces or license plates. Photos stay anonymous.',
    uploadPhoto: 'Upload barrier photo',
    sampleBarrierBtn: 'Use sample ramp photo',
    draftWithAI: 'Draft report with AI',
    confirmSubmit: 'Confirm & submit report',
    adminTitle: 'Admin · Timetables & Alerts',
  },
  hi: {
    brand: 'AmdavadGo',
    unofficialBanner: 'सैंपल डेटा · अनुमानित मान · यह आधिकारिक BRTS वेबसाइट नहीं है',
    navPlan: 'प्लान',
    navStations: 'स्टेशन',
    navCard: 'कार्ड',
    navReport: 'रिपोर्ट',
    navAdmin: 'एडमिन',
    homeTitle: 'कौन सा मार्ग चुनूं?',
    homeSub: 'अहमदाबाद BRTS, AMTS, मेट्रो और पैदल · सैंपल समय-सारणी',
    from: 'कहाँ से',
    to: 'कहाँ तक',
    arriveBy: 'पहुंचने का समय',
    findBuses: 'बस विकल्प देखें',
    askTitle: 'अपने शब्दों में पूछें',
    askPlaceholder: 'उदा. "मेरी सुबह 10 बजे नेहरूनगर में परीक्षा है"',
    askButton: 'समझें',
    voiceButton: 'बोलें',
    comfortLabel: 'आराम प्राथमिकताएं',
    lessWalking: 'कम पैदल',
    noStairs: 'सीढ़ी नहीं / रैंप',
    preferAC: 'सिर्फ AC',
    preferSeats: 'कम भीड़',
    leaveBy: 'निकलने का समय',
    riskSafe: 'सुरक्षित',
    riskTight: 'कठिन',
    riskLate: 'देरी की संभावना',
    spareLabel: 'अतिरिक्त',
    lateByLabel: 'देरी',
    fareLabel: 'किराया',
    explainRisk: 'जोखिम समझाएं',
    leftBehindTitle: 'बस छूटने की संभावना',
    crowdVeryLow: 'बहुत कम · आसानी से चढ़ें',
    crowdLight: 'हल्की भीड़ (अनुमान)',
    crowdSeatsLikely: 'सीट मिलने की संभावना',
    crowdModerateEst: 'मध्यम भीड़ (अनुमान)',
    hideExplanation: 'व्याख्या छुपाएं',
    stationsTitle: 'स्टेशन गाइड',
    nextBuses: 'अगली निर्धारित बसें (सैंपल)',
    accessibility: 'सुगम्यता',
    lastMile: 'आगे की यात्रा',
    didYouBoard: 'भीड़ बताने में मदद करें: क्या आप चढ़ पाए?',
    reportEasy: 'आसानी से चढ़े',
    reportStanding: 'खड़े होकर जगह मिली',
    reportLeftBehind: 'भीड़ से छूट गई',
    cardTitle: 'RFID कार्ड डेमो',
    cardSubtitle: 'सिमुलेटेड बैलेंस और टैप · कोई असली कार्ड नंबर नहीं रखा जाता',
    balance: 'डेमो बैलेंस',
    tapIn: 'टैप इन करें',
    tapOut: 'टैप आउट करें',
    topUp50: '+₹50 डेमो रीचार्ज',
    topUp100: '+₹100 डेमो रीचार्ज',
    reportTitle: 'बाधा फोटो रिपोर्ट',
    reportSubtitle: 'टूटा रैंप या रुका हुआ रास्ता दर्ज करें',
    privacyNoFaces: 'गोपनीयता: कृपया किसी का चेहरा फोटो में न लें। रिपोर्ट गुमनाम रहती है।',
    uploadPhoto: 'फोटो अपलोड करें',
    sampleBarrierBtn: 'सैंपल रैंप फोटो लें',
    draftWithAI: 'AI से ड्राफ्ट बनाएं',
    confirmSubmit: 'पुष्टि करें और भेजें',
    adminTitle: 'एडमिन · समय-सारणी और अलर्ट',
  },
  gu: {
    brand: 'AmdavadGo',
    unofficialBanner: 'સેમ્પલ ડેટા · અનુમાનિત માહિતી · આ અધિકૃત BRTS વેબસાઇટ નથી',
    navPlan: 'પ્લાન',
    navStations: 'સ્ટેશન',
    navCard: 'કાર્ડ',
    navReport: 'રિપોર્ટ',
    navAdmin: 'એડમિન',
    homeTitle: 'કયો રૂટ પસંદ કરું?',
    homeSub: 'અમદાવાદ BRTS, AMTS, મેટ્રો અને ચાલવાનું · સેમ્પલ ટાઈમટેબલ',
    from: 'ક્યાંથી',
    to: 'ક્યાં સુધી',
    arriveBy: 'પહોંચવાનો સમય',
    findBuses: 'બસ વિકલ્પો જુઓ',
    askTitle: 'તમારા શબ્દોમાં પૂછો',
    askPlaceholder: 'દા.ત. "મારે સવારે 10 વાગ્યે નેહરુનગર પરીક્ષા છે"',
    askButton: 'સમજો',
    voiceButton: 'બોલો',
    comfortLabel: 'આરામ પસંદગી',
    lessWalking: 'ઓછું ચાલવું',
    noStairs: 'સીડી વગર / રેમ્પ',
    preferAC: 'ફક્ત AC',
    preferSeats: 'ઓછી ભીડ',
    leaveBy: 'નીકળવાનો સમય',
    riskSafe: 'સલામત',
    riskTight: 'ઓછો સમય',
    riskLate: 'મોડા પડવાની શક્યતા',
    spareLabel: 'વધારાના',
    lateByLabel: 'મોડા',
    fareLabel: 'ભાડું',
    explainRisk: 'જોખમ સમજાવો',
    leftBehindTitle: 'બસ છૂટવાની શક્યતા',
    crowdVeryLow: 'ખૂબ ઓછી · સરળતાથી ચડો',
    crowdLight: 'ઓછી ભીડ (અંદાજ)',
    crowdSeatsLikely: 'સીટ મળવાની શક્યતા',
    crowdModerateEst: 'મધ્યમ ભીડ (અંદાજ)',
    hideExplanation: 'સમજૂતી છુપાવો',
    stationsTitle: 'સ્ટેશન માર્ગદર્શિકા',
    nextBuses: 'આગામી બસો (સેમ્પલ)',
    accessibility: 'સુગમતા',
    lastMile: 'આગળની મુસાફરી',
    didYouBoard: 'ભીડ જણાવવા મદદ કરો: તમે ચડી શક્યા?',
    reportEasy: 'સરળતાથી ચડ્યા',
    reportStanding: 'ઊભા રહેવાની જગ્યા',
    reportLeftBehind: 'ભીડથી બસ છૂટી',
    cardTitle: 'RFID કાર્ડ ડેમો',
    cardSubtitle: 'સિમ્યુલેટેડ બેલેન્સ · કોઈ અસલી કાર્ડ નંબર સાચવવામાં આવતો નથી',
    balance: 'ડેમો બેલેન્સ',
    tapIn: 'ટેપ ઇન કરો',
    tapOut: 'ટેપ આઉટ કરો',
    topUp50: '+₹50 ડેમો ટોપ-અપ',
    topUp100: '+₹100 ડેમો ટોપ-અપ',
    reportTitle: 'ફોટો અવરોધ રિપોર્ટ',
    reportSubtitle: 'તૂટેલ રેમ્પ અથવા બંધ રસ્તો નોંધાવો',
    privacyNoFaces: 'ગોપનીયતા: કૃપા કરીને ચહેરાના ફોટા ન લો. રિપોર્ટ અનામી રહે છે.',
    uploadPhoto: 'ફોટો અપલોડ કરો',
    sampleBarrierBtn: 'સેમ્પલ રેમ્પ ફોટો લો',
    draftWithAI: 'AI થી ડ્રાફ્ટ બનાવો',
    confirmSubmit: 'ખાતરી કરીને મોકલો',
    adminTitle: 'એડમિન · ટાઈમટેબલ અને એલર્ટ',
  },
};
