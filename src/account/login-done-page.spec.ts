import { LOGIN_DONE_PAGE, LOGIN_PAGE_CSP } from './login-done-page';

describe('LOGIN_DONE_PAGE', () => {
  it('when the login ends, should say it is done and show the HomeLab brand', () => {
    expect(LOGIN_DONE_PAGE).toContain('<h1>Pronto!</h1>');
    expect(LOGIN_DONE_PAGE).toContain('Você já pode fechar esta aba e voltar ao HomeLab.');
    expect(LOGIN_DONE_PAGE).toContain('<span class="name">HomeLab</span>');
    expect(LOGIN_DONE_PAGE).not.toContain('Bem-vindo');
  });

  it('when the browser loads it, should draw the 3D scene on a canvas and keep the SVG logo as fallback', () => {
    expect(LOGIN_DONE_PAGE).toContain('<canvas id="bg"');
    expect(LOGIN_DONE_PAGE).toContain('id="logo-space"');
    expect(LOGIN_DONE_PAGE).toContain('<svg class="logo"');
    expect(LOGIN_DONE_PAGE).toContain('<script src="/login-scene.js"></script>');
  });

  it('when the browser loads it, should use no outside file and no inline script', () => {
    expect(LOGIN_DONE_PAGE).not.toMatch(/<img|<link|@import|https?:\/\//i);
    expect(LOGIN_DONE_PAGE.match(/<script/g)).toHaveLength(1);
  });

  it('when the browser applies the policy, should allow scripts only from the local server itself', () => {
    expect(LOGIN_PAGE_CSP).toContain("script-src 'self'");
    expect(LOGIN_PAGE_CSP).toContain("default-src 'none'");
  });
});
