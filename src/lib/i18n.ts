export type AppLang = "en" | "te" | "hi";

export interface UIStrings {
  appName: string;
  tagline: string;
  back: string;
  home: string;
  contacts: string;
  calls: string;
  history: string;
  settings: string;
  startCall: string;
  endCall: string;
  speak: string;
  stop: string;
  showCaptions: string;
  hideCaptions: string;
  typeMessage: string;
  quickPhrases: string;
  pictures: string;
  emergency: string;
  readyToTalk: string;
  connecting: string;
  connected: string;
  offlineReady: string;
  combinedMode: string;
  textModeLabel: string;
  speechModeLabel: string;
  incomingMessages: string;
  liveCaptions: string;
  typeOrTapHint: string;
  sentToPartner: string;
  speakingOnPartner: string;
  spokenOnPartner: string;
  playedLocally: string;
  endCallConfirmTitle: string;
  endCallConfirmBody: string;
  stayInCall: string;
  leaveCall: string;
  guideTitle: string;
  skipGuide: string;
  next: string;
  done: string;
  listen: string;
  showGuide: string;
  // Home & Tools complete localization
  communicateSection: string;
  conversationSection: string;
  startCallDesc: string;
  typeToSpeak: string;
  typeMessageDesc: string;
  quickPhrasesDesc: string;
  toolsTitle: string;
  toolsSubtitle: string;
  toolsDescAac: string;
  toolsDescSpeaking: string;
  messagesTitle: string;
  messagesDesc: string;
  contactsDesc: string;
  liveCaptionsDesc: string;
  incomingMessagesDesc: string;
  typeToSpeakDesc: string;
  quickPhrasesToolsDesc: string;
  pictureBoardToolsDesc: string;
  signToText: string;
  signToTextDesc: string;
  speechToCaptions: string;
  speechToCaptionsDesc: string;
  signOutGuest: string;
  signOut: string;
}

const EN: UIStrings = {
  appName: "VocaBridge",
  tagline: "Every conversation deserves a voice.",
  back: "Back",
  home: "Home",
  contacts: "Contacts",
  calls: "Calls",
  history: "History",
  settings: "Settings",
  startCall: "Start Call",
  endCall: "End Call",
  speak: "Speak",
  stop: "Stop",
  showCaptions: "Show Captions",
  hideCaptions: "Stop Captions",
  typeMessage: "Type a message",
  quickPhrases: "Quick Phrases",
  pictures: "Picture Board",
  emergency: "Emergency",
  readyToTalk: "Ready (Local)",
  connecting: "Connecting…",
  connected: "In Call",
  offlineReady: "Offline Mode",
  combinedMode: "Switch View",
  textModeLabel: "Type & Speak",
  speechModeLabel: "Talk & Read",
  incomingMessages: "Messages from Partner",
  liveCaptions: "Live Captions",
  typeOrTapHint: "Type short words or tap a quick phrase below.",
  sentToPartner: "Sent to partner",
  speakingOnPartner: "Speaking on partner phone…",
  spokenOnPartner: "Spoken on partner phone",
  playedLocally: "Spoken on this phone",
  endCallConfirmTitle: "Leave active call?",
  endCallConfirmBody: "You are currently in a call. Do you want to end the call or stay?",
  stayInCall: "Stay in Call",
  leaveCall: "End Call",
  guideTitle: "Quick Guide",
  skipGuide: "Skip",
  next: "Next",
  done: "Got it",
  listen: "Listen",
  showGuide: "Show App Guide",
  communicateSection: "Communicate",
  conversationSection: "Conversation",
  startCallDesc: "Connect with another phone",
  typeToSpeak: "Type to Speak",
  typeMessageDesc: "Type words and speak aloud",
  quickPhrasesDesc: "One-tap everyday sentences",
  toolsTitle: "Communication Tools",
  toolsSubtitle: "Select a tool to open it on its own screen.",
  toolsDescAac: "Picture Board, Sign to Text, Captions",
  toolsDescSpeaking: "Type, Quick Phrases, Picture Board, Sign",
  messagesTitle: "Messages",
  messagesDesc: "Send and receive direct text messages",
  contactsDesc: "Connect by QR code or phonebook",
  liveCaptionsDesc: "Show spoken words as text",
  incomingMessagesDesc: "Read and hear partner messages",
  typeToSpeakDesc: "Type short words, check meaning, and speak.",
  quickPhrasesToolsDesc: "Tap ready-made everyday sentences.",
  pictureBoardToolsDesc: "Tap simple picture cards without typing.",
  signToText: "Sign to Text",
  signToTextDesc: "Use front camera to recognize 8 basic signs.",
  speechToCaptions: "Speech to Captions",
  speechToCaptionsDesc: "Show spoken words as large text.",
  signOutGuest: "Sign Out as Guest",
  signOut: "Sign Out",
};

const TE: UIStrings = {
  appName: "VocaBridge",
  tagline: "ప్రతి సంభాషణకు ఒక స్వరం ఉండాలి.",
  back: "వెనుకకు",
  home: "హోమ్",
  contacts: "కాంటాక్ట్స్",
  calls: "కాల్స్",
  history: "చరిత్ర",
  settings: "సెట్టింగ్స్",
  startCall: "కాల్ ప్రారంభించండి",
  endCall: "కాల్ ముగించండి",
  speak: "మాట్లాడు",
  stop: "ఆపు",
  showCaptions: "క్యాప్షన్లు చూపు",
  hideCaptions: "క్యాప్షన్లు ఆపు",
  typeMessage: "సందేశం టైప్ చేయండి",
  quickPhrases: "త్వరిత వాక్యాలు",
  pictures: "చిత్రాల బోర్డ్",
  emergency: "అత్యవసరం",
  readyToTalk: "సిద్ధం (లోకల్)",
  connecting: "కనెక్ట్ అవుతోంది…",
  connected: "కాల్‌లో ఉన్నారు",
  offlineReady: "ఆఫ్‌లైన్ మోడ్",
  combinedMode: "వ్యూ మార్చండి",
  textModeLabel: "టైప్ & మాట్లాడు",
  speechModeLabel: "మాట్లాడు & చదువు",
  incomingMessages: "అవతలి వారి సందేశాలు",
  liveCaptions: "లైవ్ క్యాప్షన్లు",
  typeOrTapHint: "చిన్న పదాలు టైప్ చేయండి లేదా క్రింది వాక్యాన్ని నొక్కండి.",
  sentToPartner: "పంపబడింది",
  speakingOnPartner: "అవతలి ఫోన్‌లో వినిపిస్తోంది…",
  spokenOnPartner: "అవతలి ఫోన్‌లో వినిపించింది",
  playedLocally: "ఈ ఫోన్‌లో వినిపించింది",
  endCallConfirmTitle: "కాల్ ముగించాలా?",
  endCallConfirmBody: "మీరు ప్రస్తుతం కాల్‌లో ఉన్నారు. కాల్ ముగించాలా లేదా కొనసాగించాలా?",
  stayInCall: "కాల్‌లో ఉండండి",
  leaveCall: "కాల్ ముగించండి",
  guideTitle: "త్వరిత గైడ్",
  skipGuide: "దాటవేయి",
  next: "తర్వాత",
  done: "అర్థమైంది",
  listen: "వినండి",
  showGuide: "యాప్ గైడ్ చూపు",
  communicateSection: "సంభాషణ",
  conversationSection: "సంభాషణ",
  startCallDesc: "మరొక ఫోన్‌తో కనెక్ట్ అవ్వండి",
  typeToSpeak: "టైప్ చేసి మాట్లాడు",
  typeMessageDesc: "పదాలు టైప్ చేసి బిగ్గరగా వినిపించండి",
  quickPhrasesDesc: "ఒక్క ట్యాప్‌తో రోజువారీ వాక్యాలు",
  toolsTitle: "కమ్యూనికేషన్ టూల్స్",
  toolsSubtitle: "ప్రత్యేక స్క్రీన్‌లో తెరవడానికి ఒక టూల్‌ని ఎంచుకోండి.",
  toolsDescAac: "చిత్రాల బోర్డ్, సైన్ టు టెక్స్ట్, క్యాప్షన్లు",
  toolsDescSpeaking: "టైప్, త్వరిత వాక్యాలు, చిత్రాల బోర్డ్, సైన్",
  messagesTitle: "సందేశాలు",
  messagesDesc: "నేరుగా టెక్స్ట్ సందేశాలు పంపండి, స్వీకరించండి",
  contactsDesc: "QR కోడ్ లేదా ఫోన్‌బుక్ ద్వారా కనెక్ట్ అవ్వండి",
  liveCaptionsDesc: "మాట్లాడిన మాటలను టెక్స్ట్‌గా చూపండి",
  incomingMessagesDesc: "అవతలి వారి సందేశాలు చదవండి, వినండి",
  typeToSpeakDesc: "చిన్న పదాలు టైప్ చేసి, అర్థం చూసి మాట్లాడండి.",
  quickPhrasesToolsDesc: "సిద్ధంగా ఉన్న రోజువారీ వాక్యాలను నొక్కండి.",
  pictureBoardToolsDesc: "టైప్ చేయకుండా చిత్ర కార్డులను నొక్కండి.",
  signToText: "సైన్ టు టెక్స్ట్",
  signToTextDesc: "ఫ్రంట్ కెమెరాతో 8 ప్రాథమిక సంజ్ఞలను గుర్తించండి.",
  speechToCaptions: "స్పీచ్ టు క్యాప్షన్స్",
  speechToCaptionsDesc: "మాట్లాడిన మాటలను పెద్ద అక్షరాల్లో చూపండి.",
  signOutGuest: "గెస్ట్‌గా సైన్ అవుట్ చేయండి",
  signOut: "సైన్ అవుట్",
};

const HI: UIStrings = {
  appName: "VocaBridge",
  tagline: "हर बातचीत को एक आवाज़ मिलनी चाहिए।",
  back: "वापस",
  home: "होम",
  contacts: "संपर्क",
  calls: "कॉल्स",
  history: "इतिहास",
  settings: "सेटिंग्स",
  startCall: "कॉल शुरू करें",
  endCall: "कॉल समाप्त करें",
  speak: "बोलें",
  stop: "रोकें",
  showCaptions: "कैप्शन दिखाएं",
  hideCaptions: "कैप्शन रोकें",
  typeMessage: "संदेश लिखें",
  quickPhrases: "त्वरित वाक्य",
  pictures: "चित्र बोर्ड",
  emergency: "आपातकाल",
  readyToTalk: "तैयार (लोकल)",
  connecting: "जुड़ रहा है…",
  connected: "कॉल चालू है",
  offlineReady: "ऑफ़लाइन मोड",
  combinedMode: "व्यू बदलें",
  textModeLabel: "लिखें और बोलें",
  speechModeLabel: "बोलें और पढ़ें",
  incomingMessages: "साथी के संदेश",
  liveCaptions: "लाइव कैप्शन",
  typeOrTapHint: "छोटे शब्द लिखें या नीचे कोई वाक्य चुनें।",
  sentToPartner: "भेजा गया",
  speakingOnPartner: "साथी के फ़ोन पर बोल रहा है…",
  spokenOnPartner: "साथी के फ़ोन पर बोला गया",
  playedLocally: "इस फ़ोन पर बोला गया",
  endCallConfirmTitle: "क्या कॉल छोड़ें?",
  endCallConfirmBody: "आप अभी एक कॉल में हैं। क्या आप कॉल समाप्त करना चाहते हैं?",
  stayInCall: "कॉल में रहें",
  leaveCall: "कॉल समाप्त करें",
  guideTitle: "त्वरित गाइड",
  skipGuide: "छोड़ें",
  next: "आगे",
  done: "समझ गया",
  listen: "सुनें",
  showGuide: "ऐप गाइड दिखाएं",
  communicateSection: "बातचीत",
  conversationSection: "बातचीत",
  startCallDesc: "दूसरे फ़ोन से जुड़ें",
  typeToSpeak: "लिखकर बोलें",
  typeMessageDesc: "शब्द लिखें और ज़ोर से बोलकर सुनाएं",
  quickPhrasesDesc: "एक टैप में रोज़मर्रा के वाक्य",
  toolsTitle: "कम्युनिकेशन टूल्स",
  toolsSubtitle: "अपनी अलग स्क्रीन पर खोलने के लिए कोई टूल चुनें।",
  toolsDescAac: "चित्र बोर्ड, साइन टू टेक्स्ट, कैप्शन",
  toolsDescSpeaking: "टाइप, त्वरित वाक्य, चित्र बोर्ड, साइन",
  messagesTitle: "संदेश",
  messagesDesc: "सीधे टेक्स्ट संदेश भेजें और प्राप्त करें",
  contactsDesc: "QR कोड या फ़ोनबुक से जुड़ें",
  liveCaptionsDesc: "बोले गए शब्दों को टेक्स्ट में दिखाएं",
  incomingMessagesDesc: "साथी के संदेश पढ़ें और सुनें",
  typeToSpeakDesc: "छोटे शब्द लिखें, अर्थ जांचें और बोलें।",
  quickPhrasesToolsDesc: "तैयार रोज़मर्रा के वाक्यों पर टैप करें।",
  pictureBoardToolsDesc: "बिना टाइप किए चित्र कार्ड पर टैप करें।",
  signToText: "साइन टू टेक्स्ट",
  signToTextDesc: "फ़्रंट कैमरे से 8 बुनियादी संकेत पहचानें।",
  speechToCaptions: "स्पीच टू कैप्शन",
  speechToCaptionsDesc: "बोले गए शब्दों को बड़े अक्षरों में दिखाएं।",
  signOutGuest: "गेस्ट के रूप में साइन आउट करें",
  signOut: "साइन आउट",
};

export function getUIStrings(lang: string): UIStrings {
  if (lang === "te") return TE;
  if (lang === "hi") return HI;
  return EN;
}
