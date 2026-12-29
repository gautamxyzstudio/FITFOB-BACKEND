export default [
  "strapi::errors",
  "global::global-error", // ⭐ Custom global error handler

  {
    name: "strapi::security",
    config: {
      contentSecurityPolicy: {
        useDefaults: true,
        directives: {
          "img-src": [
            "'self'",
            "data:",
            "blob:",
            "https://storage.googleapis.com",
            "https://fitfobs3.s3.ap-south-1.amazonaws.com",
          ],
          "media-src": [
            "'self'",
            "data:",
            "blob:",
            "https://storage.googleapis.com",
            "https://fitfobs3.s3.ap-south-1.amazonaws.com",
          ],
        },
      },
    },
  },
  // {
  //   name: "strapi::cors",
  //   config: {
  //     origin: process.env.CORS_ORIGIN
  //       ? process.env.CORS_ORIGIN.split(",").map((url) => url.trim())
  //       : [
  //           "http://localhost:1337",
  //           "http://localhost:5173",
  //           "http://localhost:3000",
  //           "https://admin.fitfob.com",
  //           "http://admin.fitfob.com",
  //           "https://fitfob.com",
  //           "https://www.fitfob.com",
  //           "https://admin-ffdev.xyzdemowebsites.com",
  //           "https://admin-fftest.xyzdemowebsites.com"

  //         ],
  //     methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"],
  //     headers: ["*"],
  //     keepHeadersOnError: true,
  //     credentials: true,
  //   },
  // },

{
  name: "strapi::cors",
  config: {
    origin: process.env.CORS_ORIGIN
      ? process.env.CORS_ORIGIN.split(",").map((url) => url.trim())
      : [
          "http://localhost:1337",
          "http://localhost:5173",
          "http://localhost:3000",
          "https://admin.fitfob.com",
          "https://fitfob.com",
          "https://www.fitfob.com",
          "https://admin-ffdev.xyzdemowebsites.com",
          "https://admin-fftest.xyzdemowebsites.com",
        ],
    methods: [
      "GET",
      "POST",
      "PUT",
      "PATCH",
      "DELETE",
      "HEAD",
      "OPTIONS",
    ],
    headers: ["Content-Type", "Authorization", "Accept", "Origin", "X-Timezone"],
    keepHeadersOnError: true,
    credentials: true,
  },
},

  "strapi::poweredBy",
  "strapi::logger",
  "strapi::query",
  {
    name: "strapi::body",
    config: {
      formLimit: "256mb",
      jsonLimit: "256mb",
      textLimit: "256mb",
      includeUnparsed: true,
      formidable: {
        maxFileSize: 250 * 1024 * 1024, // 250MB
        multiples: true, // ⭐ THIS is the real fix
        keepExtensions: true,
      },
    },
  },
  "strapi::session",
  "strapi::favicon",
  "strapi::public",
];
