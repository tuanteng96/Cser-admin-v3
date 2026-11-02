import { DevHelpers } from './DevHelpers'

export const AssetsHelpers = {
  toAbsoluteUrl: pathname =>
    import.meta.env.BASE_URL.replace(/\/$/, '') + pathname,
  toUrlServer: pathname =>
    DevHelpers.isDevelopment()
      ? import.meta.env.VITE_API_URL + pathname
      : '' + pathname,
  toUrlAvatarServer: pathname => {
    if (!pathname)
      return AssetsHelpers.toAbsoluteUrl('/_assets/images/no-avatar.png')
    return DevHelpers.isDevelopment()
      ? import.meta.env.VITE_API_URL + '/upload/image/' + pathname
      : '/upload/image/' + pathname
  }
}
