const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const sqlite3 = require('sqlite3').verbose();

// Inicializar la base de datos
const dbPath = path.join(__dirname, 'database.sqlite');
const db = new sqlite3.Database(dbPath);

// Crear tabla si no existe
db.serialize(() => {
  db.run(`
    CREATE TABLE IF NOT EXISTS options (
      id INTEGER PRIMARY KEY,
      text TEXT NOT NULL,
      url TEXT DEFAULT ''
    )
  `);

  // Intentar añadir la columna url si existe la tabla previa sin ella
  db.run("ALTER TABLE options ADD COLUMN url TEXT DEFAULT ''", (err) => {
    // Si da error es porque probablemente la columna ya existe, se puede ignorar
  });

  // Verificar si la tabla está vacía para poblar las opciones iniciales
  db.get('SELECT COUNT(*) as count FROM options', (err, row) => {
    if (!err && row.count === 0) {
      const stmt = db.prepare('INSERT INTO options (id, text, url) VALUES (?, ?, ?)');
      for (let i = 1; i <= 100; i++) {
        stmt.run(i, `Opción ${i}`, '');
      }
      stmt.finalize();
    }
  });
});

let mainWindow;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  mainWindow.setMenuBarVisibility(false);
  mainWindow.loadFile('ANTI-SPY.html');
}

app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

// IPC Handlers para la Base de Datos

// Obtener todas las opciones
ipcMain.handle('get-options', () => {
  return new Promise((resolve, reject) => {
    db.all('SELECT * FROM options ORDER BY id', (err, rows) => {
      if (err) {
        reject(err);
      } else {
        resolve(rows);
      }
    });
  });
});

// Guardar opciones (actualizar todos o lote)
ipcMain.handle('save-options', async (event, optionsArray) => {
  return new Promise((resolve, reject) => {
    db.serialize(() => {
      db.run('BEGIN TRANSACTION');
      const stmt = db.prepare('UPDATE options SET text = ?, url = ? WHERE id = ?');
      optionsArray.forEach((opt) => {
        stmt.run(opt.text, opt.url || '', opt.id);
      });
      stmt.finalize((err) => {
        if (err) {
          db.run('ROLLBACK');
          reject(err);
        } else {
          db.run('COMMIT');
          resolve(true);
        }
      });
    });
  });
});

// Resetear las opciones
ipcMain.handle('reset-options', () => {
  return new Promise((resolve, reject) => {
    db.serialize(() => {
      db.run('BEGIN TRANSACTION');
      const stmt = db.prepare('UPDATE options SET text = ?, url = ? WHERE id = ?');
      for (let i = 1; i <= 100; i++) {
        stmt.run(`Opción ${i}`, '', i);
      }
      stmt.finalize((err) => {
        if (err) {
          db.run('ROLLBACK');
          reject(err);
        } else {
          db.run('COMMIT');
          resolve(true);
        }
      });
    });
  });
});
