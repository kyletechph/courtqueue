import type { Venue } from '../data/types';
import { Card, Row, Txt } from './ui';
import { Icon } from './Icon';
import { plural } from '../lib/format';

export type MapProps = { venues: Venue[]; picked: string | null; onPick: (id: string) => void };

/** Web has no native map, so it lists the courts. Phones use CourtMap.native.tsx. */
export function CourtMap({ venues, picked, onPick }: MapProps) {
  return venues.map((v) => (
    <Card key={v.id} label={v.name} onPress={() => onPick(v.id)} style={{ padding: 16, margin: 8, borderWidth: v.id === picked ? 2 : 1 }}>
      <Row gap={16}><Icon name="pin" color="teal" /><Txt k="name" style={{ flex: 1 }}>{v.name}</Txt><Txt k="tag">{plural(v.courts, 'court')}</Txt></Row>
    </Card>
  ));
}
