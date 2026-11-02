module.exports = {
  plugins: [
    require('tailwindcss')(),
    require('autoprefixer')(),
    require('./scripts/bootstrap-styles.cjs')()
  ]
}
