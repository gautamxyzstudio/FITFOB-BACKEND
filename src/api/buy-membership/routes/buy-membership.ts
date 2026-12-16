export default {
  routes: [
    {
      method: "POST",
      path: "/membership-checkout/buy",
      handler: "buy-membership.buy",
      config: {
        auth: {}
      },
    },
    {
      method: "POST",
      path: "/membership-checkout/mock-buy",
      handler: "buy-membership.mockBuy",
      config: {
        auth: {},
      },
    },
  ],
};
