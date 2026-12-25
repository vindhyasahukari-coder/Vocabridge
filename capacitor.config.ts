import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.vocabridge.app",
  appName: "VocaBridge",
  webDir: "out",
  server: {
    androidScheme: "https",
    appStartPath: "/app.html",
  },
  android: {
    allowMixedContent: true,
  },
};

export default config;
