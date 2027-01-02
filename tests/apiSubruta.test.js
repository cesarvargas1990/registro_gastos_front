describe('API bajo /regastos', () => {
  const cargar = (ruta) => {
    window.history.pushState({}, '', ruta);
    let api;
    jest.isolateModules(() => {
      api = require('../src/utils/api.js');
    });
    return api;
  };

  afterEach(() => {
    window.history.pushState({}, '', '/');
    localStorage.clear();
  });

  it('usa la API de la subruta y un token que no choca con otras apps', () => {
    localStorage.setItem('authToken', 'de-otra-app');
    const api = cargar('/regastos/');

    expect(api.API_BASE).toBe(`${window.location.origin}/regastos/api`);
    expect(api.getAuthToken()).toBeNull();
    api.setAuthToken('mio');
    api.clearAuthToken();
    expect(localStorage.getItem('authToken')).toBe('de-otra-app');
  });

  it('fuera de la subruta sigue igual', () => {
    const api = cargar('/');

    expect(api.API_BASE).not.toContain('/regastos');
    api.setAuthToken('t');
    expect(localStorage.getItem('authToken')).toBe('t');
  });
});
