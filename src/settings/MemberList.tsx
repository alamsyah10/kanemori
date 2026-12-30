import { Users } from 'lucide-react'
import { t } from '../i18n'
import { type Member, removable } from '../sync/familySharing'

function role(member: Member) {
  if (member.deleted) return t('deletedMember')
  if (member.pendingOwner) return t('pendingOwner')
  switch (member.role) {
    case 'owner':
      return t('roleOwner')
    case 'writer':
      return t('roleEditor')
    case 'reader':
      return t('roleReader')
    case 'commenter':
      return t('roleCommenter')
    default:
      return t('otherRole')
  }
}

type Props = {
  members: Member[]
  disabled: boolean
  revoke: (member: Member) => void
}

export function MemberList({ members, disabled, revoke }: Props) {
  const people = members
    .filter((m) => m.type === 'user')
    .sort((a, b) => Number(b.role === 'owner') - Number(a.role === 'owner'))
  const extra =
    people.length !== members.length || people.some((m) => m.role === 'writer' && !removable(m))
  return (
    <section className="family-members" aria-labelledby="member-heading">
      <h3 id="member-heading">
        <Users size={17} aria-hidden="true" />
        {t('familyAccess')}
      </h3>
      <small>{t('accessHint')}</small>
      <ul>
        {people.map((member) => (
          <li key={member.id}>
            <div>
              <bdi>{member.emailAddress || t('hiddenEmail')}</bdi>
              <small>{role(member)}</small>
            </div>
            {removable(member) && (
              <button
                type="button"
                className="danger"
                disabled={disabled}
                aria-label={t('revokeFor', { email: member.emailAddress! })}
                onClick={() => revoke(member)}
              >
                {t('revoke')}
              </button>
            )}
          </li>
        ))}
      </ul>
      {extra && <small className="access-warning">{t('otherAccess')}</small>}
    </section>
  )
}
