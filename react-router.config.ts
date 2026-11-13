import type { Config } from "@react-router/dev/config";

export default {
  ssr: true,
  allowedActionOrigins: [
    "envisflow-add11.containers.snapdeploy.app",
  ],
} satisfies Config;