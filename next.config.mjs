const pages = process.env.PAGES === "1";
const basePath = pages ? "/somwhere" : "";
export default {
  devIndicators: false,
  basePath,
  ...(pages ? { output: "export" } : {}),
  env: { NEXT_PUBLIC_ASSETS: pages ? basePath + "/public" : "" },
};
