import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.ommishra.kinetix',
  appName: 'Kinetix',
  webDir: 'dist',
  backgroundColor: '#0A0A0B',
  android: {
    backgroundColor: '#0A0A0B',
  },
  ios: {
    backgroundColor: '#0A0A0B',
    contentInset: 'never',
  },
  plugins: {
    SplashScreen: {
      backgroundColor: '#0A0A0B',
    },
    StatusBar: {
      overlaysWebView: false,
      style: 'DARK',
      backgroundColor: '#0A0A0B',
    },
  },
};

export default config;
