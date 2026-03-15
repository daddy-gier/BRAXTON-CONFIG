const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const { spawn } = require('child_process');

let mainWindow = null;
let serverProcess = null;

if (require('electron-squirrel-startup')) app.quit();

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1000,
    minHeight: 700,
    title: 'BRAXTON-CONFIG',
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.js'),
      sandbox: false,
    },
  });

  const isDev = process.env.NODE_ENV === 'development';
  if (isDev) {
    mainWindow.loadURL('http://localhost:5174');
  } else {
    mainWindow.loadFile(path.join(__dirname, 'build/index.html'));
  }

  mainWindow.on('closed', () => { mainWindow = null; });
}

function startServer() {
  console.log('[MAIN] Starting BRAXTON-CONFIG server...');
  serverProcess = spawn('node', [path.join(__dirname, 'server/index.js')], { stdio: 'inherit' });
  serverProcess.on('exit', (code) => console.log(`[MAIN] Server exited with code ${code}`));
}

app.on('ready', () => {
  console.log('[MAIN] BRAXTON-CONFIG ready');
  const { session } = require('electron');
  session.defaultSession.setPermissionRequestHandler((webContents, permission, callback) => {
    if (permission === 'media') return callback(true);
    callback(false);
  });
  createWindow();
  startServer();
});

app.on('window-all-closed', () => {
  if (serverProcess) serverProcess.kill('SIGTERM');
  if (process.platform !== 'darwin') app.quit();
});

app.on('activate', () => {
  if (mainWindow === null) createWindow();
});

// IPC
ipcMain.handle('get-app-version', () => app.getVersion());
ipcMain.on('app-close', () => app.quit());

// Windows Speech Recognition
let speechProcess = null;
const SPEECH_PS = `
Add-Type -AssemblyName System.Speech
$rec = New-Object System.Speech.Recognition.SpeechRecognitionEngine
$rec.LoadGrammar((New-Object System.Speech.Recognition.DictationGrammar))
$rec.SetInputToDefaultAudioDevice()
$rec.EndSilenceTimeout = [TimeSpan]::FromSeconds(2)
$result = $rec.Recognize([TimeSpan]::FromSeconds(30))
if ($result) { Write-Output $result.Text } else { Write-Output "" }
$rec.Dispose()
`;

ipcMain.handle('speech-start', () => {
  if (speechProcess) { try { speechProcess.kill(); } catch {} }
  return new Promise((resolve) => {
    speechProcess = spawn('powershell', ['-NoProfile', '-Command', SPEECH_PS], { stdio: ['ignore', 'pipe', 'pipe'] });
    let output = '';
    speechProcess.stdout.on('data', (d) => { output += d.toString(); });
    speechProcess.stderr.on('data', (d) => {
      const err = d.toString().trim();
      if (err && mainWindow) mainWindow.webContents.send('speech-error', err);
    });
    speechProcess.on('close', () => {
      const text = output.trim();
      if (mainWindow) mainWindow.webContents.send('speech-result', text);
      speechProcess = null;
      resolve(text);
    });
  });
});

ipcMain.on('speech-stop', () => {
  if (speechProcess) { try { speechProcess.kill(); } catch {} speechProcess = null; }
});

console.log('[MAIN] BRAXTON-CONFIG main process loaded');
