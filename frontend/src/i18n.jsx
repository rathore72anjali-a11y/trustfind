import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api } from './api';
import { useAuth } from './AuthContext';

/**
 * Interface language for the app shell and sign-in screens. Report content,
 * notifications and email are free text written by members and moderators, so
 * they are never machine-translated here.
 */
const DICT = {
  en: {
    'nav.browse': 'Browse',
    'nav.lost': 'Lost',
    'nav.found': 'Found',
    'nav.map': 'Map',
    'nav.dashboard': 'Dashboard',
    'nav.matches': 'Matches',
    'nav.messages': 'Messages',
    'nav.notifications': 'Notifications',
    'nav.qr': 'QR registry',
    'nav.organizations': 'Organizations',
    'nav.analytics': 'Analytics',
    'nav.settings': 'Account settings',
    'nav.help': 'Help & contact',
    'nav.admin': 'Admin',
    'nav.adminDashboard': 'Admin dashboard',
    'nav.howItWorks': 'How it works',
    'nav.signIn': 'Sign in',
    'nav.createAccount': 'Create account',
    'nav.logout': 'Log out',
    'nav.signingOut': 'Signing out…',
    'nav.lightMode': 'Light mode',
    'nav.darkMode': 'Dark mode',
    'nav.switchTheme': 'Switch to {mode} mode',
    'nav.language': 'Language',
    'nav.skip': 'Skip to content',
    'nav.signedOut': 'You have been signed out.',

    'foot.tagline':
      'A privacy-first lost and found platform. Report an item, review similarity signals, verify a claim, and record the handover safely.',
    'foot.private': 'Private by default',
    'foot.explore': 'Explore',
    'foot.trust': 'Trust & safety',
    'foot.account': 'Account',
    'foot.browse': 'Browse items',
    'foot.lost': 'Lost items',
    'foot.found': 'Found items',
    'foot.map': 'Lost & found map',
    'foot.how': 'How it works',
    'foot.help': 'Help centre',
    'foot.matching': 'How matching works',
    'foot.privacy': 'Privacy policy',
    'foot.terms': 'Terms of use',
    'foot.contact': 'Contact & support',
    'foot.dashboard': 'Dashboard',
    'foot.reportLost': 'Report lost item',
    'foot.reportFound': 'Report found item',
    'foot.settings': 'Privacy & settings',
    'foot.signIn': 'Sign in',
    'foot.register': 'Create account',
    'foot.rights':
      'Approximate locations only. AI similarity is not proof of ownership and every claim is reviewed by a person.',
    'foot.docs': 'Project information and limitations are documented in the help centre.',

    'login.title': 'Welcome back',
    'login.subtitle': 'Sign in to manage reports, review matches, and follow your claims.',
    'login.email': 'Email address',
    'login.password': 'Password',
    'login.forgot': 'Forgot password?',
    'login.submit': 'Sign in',
    'login.signing': 'Signing in…',
    'login.new': 'New to TrustFind?',
    'login.create': 'Create an account',
    'login.secure': 'Secure sign-in',
    'login.private': 'Your details stay private',
    'login.otpTitle': 'Check your email',
    'login.otpHint': 'Two-factor sign-in is on. Enter the 6-digit code sent to {sentTo}.',
    'login.otpCode': 'Six-digit code',
    'login.verify': 'Verify and sign in',
    'login.verifying': 'Verifying…',
    'login.resend': 'Send a new code',
    'login.useAnother': 'Use a different account',
    'login.codeSent': 'A new code has been sent.',
    'login.devCode': 'Local development code: {code}',

    'browse.title': 'Browse lost and found',
    'browse.lostTitle': 'Lost items',
    'browse.foundTitle': 'Found items',
    'browse.subtitle':
      'Search public reports by item, place and date. Private verification notes, contact details and claim evidence are never shown here.',
    'browse.saveSearch': 'Save this search',
    'browse.saveSearchName': 'Name this search',
    'browse.saved': 'Search saved. Open it from your dashboard.',
    'browse.saveFailed': 'Could not save this search.',
    'browse.loginToSave': 'Sign in to save searches.',
    'browse.mapView': 'Map view',
    'browse.reportLost': 'Report lost',
    'browse.reportFound': 'Report found',

    'common.loading': 'Loading…',
    'common.save': 'Save',
    'common.cancel': 'Cancel',
    'common.retry': 'Try again'
  },
  hi: {
    'nav.browse': 'ब्राउज़',
    'nav.lost': 'खोया',
    'nav.found': 'मिला',
    'nav.map': 'नक्शा',
    'nav.dashboard': 'डैशबोर्ड',
    'nav.matches': 'मिलान',
    'nav.messages': 'संदेश',
    'nav.notifications': 'सूचनाएँ',
    'nav.qr': 'QR रजिस्ट्री',
    'nav.organizations': 'संस्थाएँ',
    'nav.analytics': 'विश्लेषण',
    'nav.settings': 'खाता सेटिंग्स',
    'nav.help': 'सहायता और संपर्क',
    'nav.admin': 'एडमिन',
    'nav.adminDashboard': 'एडमिन डैशबोर्ड',
    'nav.howItWorks': 'यह कैसे काम करता है',
    'nav.signIn': 'साइन इन',
    'nav.createAccount': 'खाता बनाएँ',
    'nav.logout': 'लॉग आउट',
    'nav.signingOut': 'साइन आउट हो रहा है…',
    'nav.lightMode': 'लाइट मोड',
    'nav.darkMode': 'डार्क मोड',
    'nav.switchTheme': '{mode} मोड पर जाएँ',
    'nav.language': 'भाषा',
    'nav.skip': 'मुख्य सामग्री पर जाएँ',
    'nav.signedOut': 'आप साइन आउट हो गए हैं।',

    'foot.tagline':
      'गोपनीयता-प्रथम खोया-पाया प्लेटफ़ॉर्म। वस्तु दर्ज करें, मिलान संकेत देखें, दावा सत्यापित करें और सुरक्षित रूप से हैंडओवर दर्ज करें।',
    'foot.private': 'डिफ़ॉल्ट रूप से निजी',
    'foot.explore': 'खोजें',
    'foot.trust': 'भरोसा और सुरक्षा',
    'foot.account': 'खाता',
    'foot.browse': 'वस्तुएँ ब्राउज़ करें',
    'foot.lost': 'खोई वस्तुएँ',
    'foot.found': 'मिली वस्तुएँ',
    'foot.map': 'खोया-पाया नक्शा',
    'foot.how': 'यह कैसे काम करता है',
    'foot.help': 'सहायता केंद्र',
    'foot.matching': 'मिलान कैसे होता है',
    'foot.privacy': 'गोपनीयता नीति',
    'foot.terms': 'उपयोग की शर्तें',
    'foot.contact': 'संपर्क और सहायता',
    'foot.dashboard': 'डैशबोर्ड',
    'foot.reportLost': 'खोई वस्तु दर्ज करें',
    'foot.reportFound': 'मिली वस्तु दर्ज करें',
    'foot.settings': 'गोपनीयता और सेटिंग्स',
    'foot.signIn': 'साइन इन',
    'foot.register': 'खाता बनाएँ',
    'foot.rights':
      'केवल अनुमानित स्थान दिखाए जाते हैं। AI समानता स्वामित्व का प्रमाण नहीं है और हर दावे की समीक्षा एक व्यक्ति करता है।',
    'foot.docs': 'परियोजना की जानकारी और सीमाएँ सहायता केंद्र में दर्ज हैं।',

    'login.title': 'फिर से स्वागत है',
    'login.subtitle': 'रिपोर्ट प्रबंधित करने, मिलान देखने और दावों की स्थिति जानने के लिए साइन इन करें।',
    'login.email': 'ईमेल पता',
    'login.password': 'पासवर्ड',
    'login.forgot': 'पासवर्ड भूल गए?',
    'login.submit': 'साइन इन',
    'login.signing': 'साइन इन हो रहा है…',
    'login.new': 'TrustFind पर नए हैं?',
    'login.create': 'खाता बनाएँ',
    'login.secure': 'सुरक्षित साइन-इन',
    'login.private': 'आपकी जानकारी निजी रहती है',
    'login.otpTitle': 'अपना ईमेल देखें',
    'login.otpHint': 'दो-चरणीय साइन-इन चालू है। {sentTo} पर भेजा गया 6 अंकों का कोड दर्ज करें।',
    'login.otpCode': 'छह अंकों का कोड',
    'login.verify': 'सत्यापित करें और साइन इन करें',
    'login.verifying': 'सत्यापित हो रहा है…',
    'login.resend': 'नया कोड भेजें',
    'login.useAnother': 'दूसरे खाते का उपयोग करें',
    'login.codeSent': 'नया कोड भेज दिया गया है।',
    'login.devCode': 'लोकल डेवलपमेंट कोड: {code}',

    'browse.title': 'खोई और मिली वस्तुएँ ब्राउज़ करें',
    'browse.lostTitle': 'खोई वस्तुएँ',
    'browse.foundTitle': 'मिली वस्तुएँ',
    'browse.subtitle':
      'वस्तु, स्थान और तारीख से सार्वजनिक रिपोर्ट खोजें। निजी सत्यापन नोट्स, संपर्क विवरण और दावा साक्ष्य यहाँ कभी नहीं दिखाए जाते।',
    'browse.saveSearch': 'यह खोज सहेजें',
    'browse.saveSearchName': 'इस खोज का नाम दें',
    'browse.saved': 'खोज सहेजी गई। इसे अपने डैशबोर्ड से खोलें।',
    'browse.saveFailed': 'यह खोज सहेजी नहीं जा सकी।',
    'browse.loginToSave': 'खोज सहेजने के लिए साइन इन करें।',
    'browse.mapView': 'नक्शा दृश्य',
    'browse.reportLost': 'खोई वस्तु दर्ज करें',
    'browse.reportFound': 'मिली वस्तु दर्ज करें',

    'common.loading': 'लोड हो रहा है…',
    'common.save': 'सहेजें',
    'common.cancel': 'रद्द करें',
    'common.retry': 'फिर प्रयास करें'
  }
};

const I18nContext = createContext(null);

function initialLanguage() {
  const saved = localStorage.getItem('tf_lang');
  if (saved === 'hi' || saved === 'en') return saved;
  return 'en';
}

export function I18nProvider({ children }) {
  const { user } = useAuth();
  const [lang, setLang] = useState(initialLanguage);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  useEffect(() => {
    // No explicit choice on this device yet: follow the saved account locale.
    if (!localStorage.getItem('tf_lang') && (user?.locale === 'hi' || user?.locale === 'en')) {
      setLang(user.locale);
    }
  }, [user?.locale]);

  const t = useCallback(
    (key, vars) => {
      let text = DICT[lang]?.[key] ?? DICT.en[key] ?? key;
      if (vars) {
        for (const [name, value] of Object.entries(vars)) {
          text = text.replaceAll(`{${name}}`, String(value));
        }
      }
      return text;
    },
    [lang]
  );

  const changeLanguage = useCallback(
    async (next) => {
      const value = next === 'hi' ? 'hi' : 'en';
      setLang(value);
      localStorage.setItem('tf_lang', value);
      if (user) {
        try {
          await api('/auth/me', { method: 'PATCH', body: { locale: value } });
        } catch {
          // The local choice still applies; the profile update will retry next time.
        }
      }
    },
    [user]
  );

  const value = useMemo(() => ({ lang, t, changeLanguage }), [lang, t, changeLanguage]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const context = useContext(I18nContext);
  if (!context) throw new Error('useI18n must be used inside I18nProvider.');
  return context;
}
