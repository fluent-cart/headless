/** @type {import('next').NextConfig} */
export default {
  // The catalog is static; the store's rebuild hook refreshes it (app/api/revalidate)
  poweredByHeader: false,
};
