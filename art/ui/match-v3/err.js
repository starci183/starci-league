window.addEventListener('error', e => { document.title = 'ERR ' + e.message + ' @' + e.lineno; });
