import { Family } from '../sync/family'
import { FamilyAccess } from './FamilyAccess'
import { t, message, locale } from '../i18n'
import { CloudOff, RefreshCw } from 'lucide-react'
import { download } from '../storage'
import { DriveConnection, type ConnectionProps } from './DriveConnection'

export function DriveSettings({ local, sync, ...connection }: ConnectionProps) {
  const sharing =
    sync.drive instanceof Family && sync.drive.documentId === local.family?.documentId
      ? sync.drive.sharing
      : undefined
  const status =
    sync.status === 'Lokal'
      ? sync.drive
        ? t('driveConnected')
        : t('driveDisconnected')
      : message(sync.status)
  return (
    <section className={connection.setup ? 'family-setup' : 'rule'}>
      {!connection.setup && <h3>{t('driveOptional')}</h3>}
      {connection.setup && !local.family && (
        <h3>
          {connection.invitedId
            ? t('invitationTitle')
            : connection.setup === 'create'
              ? t('createBook')
              : t('joinBook')}
        </h3>
      )}
      {(!connection.setup || local.family) && (
        <p
          className={sync.status.startsWith('Tersinkron') ? 'drive-status synced' : 'drive-status'}
          role="status"
        >
          {status}
        </p>
      )}
      {local.family && sync.drive && connection.setup === 'join' && <p>{t('joinedFamily')}</p>}
      {local.family && connection.setup !== 'join' && (
        <div className="box">
          <b>{t('familyTitle')}</b>
          {sharing ? (
            <FamilyAccess
              sharing={sharing}
              ready={sync.status.startsWith('Tersinkron') && !sync.conflicts.length}
            />
          ) : (
            <p>{t('sharing')}</p>
          )}
          <p>{t('sharePhrase')}</p>
          <a
            href={
              'https://docs.google.com/document/d/' +
              encodeURIComponent(local.family.documentId) +
              '/edit'
            }
            target="_blank"
            rel="noreferrer"
          >
            {t('openDoc')}
          </a>
        </div>
      )}
      {sync.drive ? (
        <>
          {!connection.setup && (
            <div className="actions">
              <button className="secondary" onClick={sync.sync}>
                <RefreshCw />
                {t('sync')}
              </button>
              <button className="secondary" onClick={sync.disconnect}>
                <CloudOff />
                {t('disconnect')}
              </button>
            </div>
          )}
          {sync.conflicts.length > 0 && (
            <div className="box">
              <b>{t('chooseVersion')}</b>
              <p>{t('conflictHint')}</p>
              {sync.conflicts.map((v, i) => (
                <div key={i}>
                  <p>
                    {v === local
                      ? t('thisDevice')
                      : local.family
                        ? t('familyDrive')
                        : t('version') + ' ' + (i + 1)}{' '}
                    • {new Date(v.updated).toLocaleString(locale())} •{' '}
                    {t('entries', { n: v.book.entries.length })}
                  </p>
                  <div className="actions">
                    <button
                      className="secondary"
                      onClick={() =>
                        download(new Blob([JSON.stringify(v.book)]), 'versi-' + i + '.json')
                      }
                    >
                      {t('download')}
                    </button>
                    <button className="primary" onClick={() => sync.resolve(v)}>
                      {t('chooseThis')}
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
      <small>{t('driveHint')}</small>
    </section>
  )
}
