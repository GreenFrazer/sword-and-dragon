// ======================= START =======================
resetGame();
showTitle();
try { importSaveFromHash(); } catch (e) {}
try { importDuelFromHash(); } catch (e) {}
try { importSagaFromHash(); } catch (e) {}
try { importScrollFromHash(); } catch (e) {}
requestAnimationFrame(update);
if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator && /^https?:/.test(location.protocol)) { try { navigator.serviceWorker.register('sw.js').catch(() => {}); } catch (e) {} }
