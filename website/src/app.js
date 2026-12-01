/* Satu-satunya interaksi: tombol salin SHA-256. */
(function () {
  'use strict'

  function legacyCopy(text) {
    var area = document.createElement('textarea')
    area.value = text
    area.setAttribute('readonly', '')
    area.style.position = 'fixed'
    area.style.opacity = '0'
    document.body.appendChild(area)
    area.select()
    var ok = false
    try {
      ok = document.execCommand('copy')
    } catch (err) {
      ok = false
    }
    document.body.removeChild(area)
    return ok
  }

  function copy(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text).then(
        function () {
          return true
        },
        function () {
          return legacyCopy(text)
        },
      )
    }
    return Promise.resolve(legacyCopy(text))
  }

  var buttons = document.querySelectorAll('[data-copy]')
  Array.prototype.forEach.call(buttons, function (button) {
    button.addEventListener('click', function () {
      copy(button.getAttribute('data-copy') || '').then(function (ok) {
        if (!ok) return
        var label = button.textContent
        button.textContent = 'Tersalin'
        window.setTimeout(function () {
          button.textContent = label
        }, 1600)
      })
    })
  })
})()
