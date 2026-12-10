import { execFileSync, spawn } from 'node:child_process';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';

import {
  _electron as electron,
  expect,
  test,
  type ElectronApplication,
  type Page,
} from '@playwright/test';

const root = path.resolve(__dirname, '..');

/**
 * Tudo (userData, raiz de dados, biblioteca, jobs, chats) vive numa pasta temporária: não toca nos
 * dados reais. A raiz de dados (Documentos/HomeLab) é trocada por `HOMELAB_DATA_ROOT_DIR`.
 */
function makeUserData(withSettings: boolean): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'homelab-e2e-'));

  if (withSettings) {
    const libraryDir = path.join(dir, 'library');
    const configDir = path.join(dataRoot(dir), 'config');

    fs.mkdirSync(libraryDir, { recursive: true });
    fs.mkdirSync(configDir, { recursive: true });
    fs.writeFileSync(path.join(configDir, 'settings.json'), JSON.stringify({ paths: { libraryDir } }));
  }

  return dir;
}

const dataRoot = (dir: string): string => path.join(dir, 'data-root');

/** Variáveis que isolam o app do computador real (userData e raiz de dados). */
const isolatedEnv = (dir: string): NodeJS.ProcessEnv => ({
  ...process.env,
  HOMELAB_USER_DATA_DIR: dir,
  // Os testes não consultam o GitHub atrás de versão nova.
  HOMELAB_UPDATES: 'off',
  // Sem login: o bypass só existe fora do app instalado.
  HOMELAB_ACCOUNT_BYPASS: '1',
  HOMELAB_DATA_ROOT_DIR: dataRoot(dir),
});

/** Janela principal: a primeira janela pode ser a tela de abertura (splash), que some sozinha. */
async function mainWindow(app: ElectronApplication): Promise<Page> {
  await app.firstWindow();
  const isMain = (window: Page) => !window.url().includes('splash.html') && window.url() !== '';

  await expect.poll(() => app.windows().filter(isMain).length, { timeout: 20_000 }).toBeGreaterThan(0);

  return app.windows().find(isMain)!;
}

function launch(userData: string): Promise<ElectronApplication> {
  return electron.launch({
    args: [root],
    env: isolatedEnv(userData),
  });
}

/** Portas TCP em escuta do processo principal e dos filhos (só Windows). */
function listeningPorts(pid: number): number[] {
  const script = `
    $ids = @(${pid})
    do {
      $more = Get-CimInstance Win32_Process | Where-Object { $ids -contains $_.ParentProcessId -and $ids -notcontains $_.ProcessId } | ForEach-Object { $_.ProcessId }
      $ids += $more
    } while ($more)
    Get-NetTCPConnection -State Listen -ErrorAction SilentlyContinue | Where-Object { $ids -contains $_.OwningProcess } | ForEach-Object { $_.LocalPort }
  `;
  const out = execFileSync('powershell', ['-NoProfile', '-Command', script], { encoding: 'utf8' });

  return out.split(/\s+/).filter(Boolean).map(Number);
}

test.describe('app com configuração existente', () => {
  let app: ElectronApplication;
  const httpRequests: string[] = [];

  test.beforeAll(async () => {
    app = await launch(makeUserData(true));
  });

  test.afterAll(async () => {
    await app.close();
  });

  test('when the app opens, should show the home with the sidebar and check the services', async () => {
    const page = await mainWindow(app);
    page.on('request', (request) => {
      if (/^https?:/.test(request.url())) httpRequests.push(request.url());
    });
    await page.reload();

    await expect(page.getByText('Central de controle do seu ambiente.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Conversa', exact: true })).toBeVisible();
    await expect(page.getByText('Acesso rápido aos serviços do seu ambiente.')).toBeVisible();
  });

  test('when navigating through the main screens, should render each one', async () => {
    const page = await mainWindow(app);
    const screens: [string, string | RegExp][] = [
      ['Páginas', 'Seus conhecimentos organizados por tema.'],
      ['Livros', /Livros/],
      ['Conversa', 'Como posso te ajudar hoje?'],
      ['Consumo', 'Monitora o consumo de AI'],
      ['Nova tarefa', 'Selecione o tipo de tarefa'],
      ['Em andamento', 'Acompanhe o processamento dos jobs'],
    ];

    for (const [link, expected] of screens) {
      await page.getByRole('button', { name: link, exact: true }).click();
      await expect(page.getByText(expected).first()).toBeVisible();
    }
  });

  test('when creating an article, should save it and open it in the library', async () => {
    const page = await mainWindow(app);

    await page.getByRole('button', { name: 'Nova página', exact: true }).click();
    await page.getByLabel('Título').fill('Ligações Peptídicas');
    await page.getByLabel('Categoria').fill('Química');
    await page.getByLabel('Subcategoria').fill('Ligações');
    await page.getByLabel('Adicionar tag').fill('bioquímica');
    await page.getByLabel('Adicionar tag').press('Enter');
    await page.getByLabel('Conteúdo').fill('# Olá\n\nTexto do artigo.');
    await page.getByRole('button', { name: /Salvar página/ }).click();

    await expect(page.getByRole('heading', { name: 'Ligações Peptídicas' }).first()).toBeVisible();
    await expect(page).toHaveURL(/#?\/library\/.+/);
  });

  test('when the app ran, should not have made any http request', () => {
    expect(httpRequests).toEqual([]);
  });
});

test('when a new user opens the app, should land on the settings without a gemini key', async () => {
  const app = await launch(makeUserData(false));

  try {
    // A janelinha de abertura (splash) some sozinha; fica só a janela principal, já nas Configurações.
    await expect
      .poll(
        () =>
          app
            .windows()
            .map((window) => window.url())
            .filter((url) => !url.includes('splash.html')).length,
        { timeout: 20_000 },
      )
      .toBe(1);

    const page = app.windows().find((window) => !window.url().includes('splash.html'))!;

    await expect(page).toHaveURL(/\/settings\?section=external/, { timeout: 20_000 });
    await expect(page.getByRole('heading', { level: 2, name: 'IAs externas' })).toBeVisible();
  } finally {
    await app.close();
  }
});

test('when the app runs on its own, should not listen on any tcp port', async () => {
  test.skip(process.platform !== 'win32', 'verificação de portas só no Windows');

  // Sem o Playwright: ele próprio abre uma porta de depuração no Electron que controla.
  const electronBinary = require('electron') as unknown as string;
  const child = spawn(electronBinary, [root], {
    env: isolatedEnv(makeUserData(true)),
    stdio: 'ignore',
  });

  try {
    await new Promise((resolve) => setTimeout(resolve, 10_000));

    expect(listeningPorts(child.pid as number)).toEqual([]);
  } finally {
    execFileSync('taskkill', ['/PID', String(child.pid), '/T', '/F']);
  }
});

/**
 * Encerra o Electron que o `app.relaunch()` abre. A pasta de dados vai por variável de ambiente
 * (não aparece na linha de comando), então filtra pelo executável deste projeto. Roda sem outro
 * Electron do projeto aberto (o Playwright já fechou o primeiro).
 */
function killRelaunchedInstances(): void {
  const exe = path.join(root, 'node_modules', 'electron', 'dist', 'electron.exe').replace(/'/g, "''");
  const script = `Get-CimInstance Win32_Process -Filter "Name='electron.exe'" | Where-Object { $_.ExecutablePath -eq '${exe}' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }`;

  execFileSync('powershell', ['-NoProfile', '-Command', script]);
}

test('when saving the gemini key and restarting right away, should keep the key readable', async () => {
  test.skip(process.platform !== 'win32', 'limpeza de processos só no Windows');
  test.setTimeout(90_000);
  const userData = makeUserData(true);
  const first = await launch(userData);
  const page = await mainWindow(first);

  const saved = await page.evaluate(() =>
    window.api.invoke('providers:external:save', { id: 'gemini', apiKey: 'chave-falsa-e2e-123' }),
  );
  expect(saved).toMatchObject({ ok: true });

  const closed = first.waitForEvent('close');
  void page.evaluate(() => window.api.invoke('app:relaunch')).catch(() => undefined);
  await closed;
  killRelaunchedInstances();
  await new Promise((resolve) => setTimeout(resolve, 3000));

  const localState = fs.readFileSync(path.join(userData, 'Local State'), 'utf8');
  expect(localState).toContain('"encrypted_key"');

  const second = await launch(userData);

  try {
    const result = (await (await mainWindow(second)).evaluate(() =>
      window.api.invoke('providers:external:list'),
    )) as { ok: true; data: Array<{ id: string; configured: boolean }> };

    expect(result.data.find((provider) => provider.id === 'gemini')?.configured).toBe(true);
  } finally {
    await second.close();
  }
});
