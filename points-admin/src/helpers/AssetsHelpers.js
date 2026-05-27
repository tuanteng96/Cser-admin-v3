const toAbsoluteUrl = (pathname, path = "/upload/image/") => {
  return import.meta.env.VITE_HOST + path + pathname;
};

const AssetsHelpers = {
  toAbsoluteUrl,
};

export default AssetsHelpers;
