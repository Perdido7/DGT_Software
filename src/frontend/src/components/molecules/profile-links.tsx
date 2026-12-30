import { useBundle } from '@/app/bundle';
import { analytics } from '@/lib/analytics';

/** Links to the places where the owner can be checked. A link without an address is left out. */
export function ProfileLinks({ className = 'link', repository = false }: { className?: string; repository?: boolean }) {
  const { ui, content } = useBundle();
  const { contact } = content.profile;
  const links = [['linkedin', contact.linkedin], ['github', contact.github], ['repository', repository ? contact.repository : null]] as const;
  return links.map(
    ([id, address]) =>
      address && (
        <a key={id} href={address} rel="noopener" className={className} onClick={() => analytics.track('link_click', id)}>
          {ui.contact[id]}
        </a>
      ),
  );
}
