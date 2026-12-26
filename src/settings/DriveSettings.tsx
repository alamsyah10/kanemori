import { CloudOff, RefreshCw } from 'lucide-react'
import { download } from '../storage'
import { DriveConnection, type ConnectionProps } from './DriveConnection'

type DriveProps = ConnectionProps & { error: string }

export function DriveSettings({ local, sync, error, ...connection }: DriveProps) {
  return (
    <section className="rule">
      <h3>Google Drive • opsional</h3>
      <p role="status">{sync.status}</p>
      {local.family && (
        <div className="box">
          <b>Kanemori • Keluarga</b>
          <p>
            Pemilik dapat membagikan dokumen ke Gmail pasangan sebagai Editor dengan akses umum
            Dibatasi. Jangan edit isi dokumen langsung.
          </p>
          <a
            href={
              'https://docs.google.com/document/d/' +
              encodeURIComponent(local.family.documentId) +
              '/edit'
            }
            target="_blank"
            rel="noreferrer"
          >
            Buka dokumen untuk berbagi ↗
          </a>
        </div>
      )}
      {error && <div className="notice">{error}</div>}
      {sync.drive ? (
        <>
          <div className="actions">
            <button className="secondary" onClick={sync.sync}>
              <RefreshCw />
              Sinkronkan
            </button>
            <button className="secondary" onClick={sync.disconnect}>
              <CloudOff />
              Putuskan
            </button>
          </div>
          {sync.conflicts.length > 0 && (
            <div className="box">
              <b>Pilih satu versi</b>
              <p>
                Pilihan ini berlaku untuk seluruh buku. Unduh JSON kedua versi sebelum memilih, lalu
                catat ulang perubahan yang masih kurang. File unduhan ini tidak terenkripsi.
              </p>
              {sync.conflicts.map((v, i) => (
                <div key={i}>
                  <p>
                    {v === local
                      ? 'Perangkat ini'
                      : local.family
                        ? 'Drive keluarga'
                        : 'Versi ' + (i + 1)}{' '}
                    • {new Date(v.updated).toLocaleString('id-ID')} • {v.book.entries.length}{' '}
                    catatan
                  </p>
                  <div className="actions">
                    <button
                      className="secondary"
                      onClick={() =>
                        download(new Blob([JSON.stringify(v.book)]), 'versi-' + i + '.json')
                      }
                    >
                      Unduh
                    </button>
                    <button className="primary" onClick={() => sync.resolve(v)}>
                      Pilih versi ini
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      ) : (
        <DriveConnection {...connection} local={local} sync={sync} />
      )}
      <small>
        Drive menyimpan salinan terenkripsi. Sinkronisasi berjalan saat aplikasi terbuka dan sesi
        aktif. Setelah dimuat ulang atau sesi berakhir, hubungkan kembali.
      </small>
    </section>
  )
}
