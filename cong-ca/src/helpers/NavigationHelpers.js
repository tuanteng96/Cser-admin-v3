export const goBack = (navigate, fallbackPath = '/') => {
  try {
    if (window?.history?.length > 1) {
      window.history.back()
      return
    }
  } catch (error) {
    // Ignore and fallback below
  }

  if (document?.referrer) {
    window.location.replace(document.referrer)
    return
  }

  navigate(fallbackPath)
}
