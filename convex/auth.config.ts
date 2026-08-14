export default {
  providers: [
    {
      domain:
        process.env.CONVEX_SITE_URL ??
        "https://outstanding-peacock-486.eu-west-1.convex.site",
      applicationID: "convex",
    },
  ],
};
// export default {
//   providers: [
//     {
//       // Must match your Convex deployment domain (region + .convex.cloud)
//       domain: "https://outstanding-peacock-486.eu-west-1.convex.cloud",
//       applicationID: "convex",
//     },
//   ],
// };
