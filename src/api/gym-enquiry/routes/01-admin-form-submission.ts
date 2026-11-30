export default {
  routes: [
    {
      method: "GET",
      path: "/admin/form-submissions",
      handler: "gym-enquiry.adminListSubmissions",
      config: {
        auth: {},
      },
    },
    {
      method: "GET",
      path: "/admin/form-submissions/:id",
      handler: "gym-enquiry.adminGetSubmission",
      config: {
        auth: {},
      },
    },
    {
      method: "POST",
      path: "/admin/form-submissions",
      handler: "gym-enquiry.adminCreateSubmission",
      config: {
        auth: {},
      },
    },
    {
      method: "PUT",
      path: "/admin/form-submissions/:id/status",
      handler: "gym-enquiry.adminUpdateStatus",
      config: {
        auth: {},
      },
    },
    {
      method: "POST",
      path: "/admin/form-submissions/:id/read",
      handler: "gym-enquiry.adminMarkRead",
      config: {
        auth: {},
      },
    },
  ],
};
