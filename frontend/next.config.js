/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  images: {
    unoptimized: true,
  },
  async rewrites() {
    // GLTFLoader fetches 3D mesh_url (e.g. /static/meshes/x.glb) against the page
    // origin, but in local dev the mesh files are only served by the FastAPI
    // backend (:8000). Proxy /static/* to the backend so the 3D viewer's
    // GLTFLoader can load the mesh same-origin. No effect in production, where
    // the app and mesh statics share one origin.
    if (process.env.NODE_ENV !== "development") return [];
    return [
      {
        source: "/static/:path*",
        destination: "http://localhost:8000/static/:path*",
      },
    ];
  },
};

export default nextConfig;
