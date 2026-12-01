import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'id.montorcheck.app',
  appName: 'MontorCheck',
  webDir: 'dist',
  backgroundColor: '#070a0f',
  android: {
    backgroundColor: '#070a0f',
    allowMixedContent: false,
    captureInput: true,
    webContentsDebuggingEnabled: true,
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 900,
      backgroundColor: '#070a0f',
      androidScaleType: 'CENTER_CROP',
      showSpinner: false,
    },
  },
}

export default config
