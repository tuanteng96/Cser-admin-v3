import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { Provider } from 'react-redux'
import AuthInit from 'src/features/Auth/AuthInit'
import ClassPage from 'src/features/Class'
import Home from 'src/features/Home'

function App({ store }) {
  const { i18n } = useTranslation()

  const queryString = window.location.search
  const urlParams = new URLSearchParams(queryString)

  const lang = urlParams.get('lang') || 'vi'
  const type = urlParams.get('type') || ''

  useEffect(() => {
    i18n.changeLanguage(lang)
  }, [i18n, lang])

  return (
    <Provider store={store}>
      <AuthInit>
        {type === 'class' && <ClassPage />}
        {!type && <Home />}
      </AuthInit>
    </Provider>
  )
}

export default App
