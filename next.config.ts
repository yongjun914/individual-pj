import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // 학회비 납부 관리는 학생회원 관리 아래로 옮겼다 (예전 주소로 들어와도 열리게)
  async redirects() {
    return [{ source: "/events/dues", destination: "/members/dues", permanent: true }];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
