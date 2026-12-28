import { useEffect, useRef } from 'react';
import { View } from 'react-native';
import MapView, { Marker } from 'react-native-maps';
import { plural } from '../lib/format';
import { c } from '../theme';
import type { MapProps } from './CourtMap';
import { Txt } from './ui';

export function CourtMap({ venues, picked, onPick }: MapProps) {
  const map = useRef<MapView>(null);
  useEffect(() => {
    if (venues.length) map.current?.fitToCoordinates(venues.map((v) => ({ latitude: v.lat, longitude: v.lng })), { edgePadding: { top: 80, bottom: 240, left: 60, right: 60 }, animated: false });
  }, [venues]);
  return (
    <MapView ref={map} style={{ flex: 1 }} initialRegion={{ latitude: 14.58, longitude: 121.06, latitudeDelta: 0.15, longitudeDelta: 0.15 }}>
      {venues.map((v) => (
        <Marker key={`${v.id}-${v.id === picked}`} coordinate={{ latitude: v.lat, longitude: v.lng }} onPress={() => onPick(v.id)} title={v.name}>
          <View style={{ alignItems: 'center' }}>
            <View style={{ backgroundColor: v.id === picked ? c.ink : c.teal, borderColor: c.card, borderWidth: 3, borderRadius: 16, paddingHorizontal: 12, paddingVertical: 6 }}><Txt k="s" color="card" maxFontSizeMultiplier={1}>{plural(v.courts, 'court')}</Txt></View>
            <View style={{ borderLeftWidth: 10, borderRightWidth: 10, borderTopWidth: 12, borderLeftColor: 'transparent', borderRightColor: 'transparent', borderTopColor: v.id === picked ? c.ink : c.teal, marginTop: -3 }} />
          </View>
        </Marker>
      ))}
    </MapView>
  );
}
