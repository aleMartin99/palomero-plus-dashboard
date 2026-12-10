import { useEffect, useRef } from 'react';
import { APIProvider, Map, Marker, useMapsLibrary } from '@vis.gl/react-google-maps';
import { Button, Input, Space, type InputRef } from 'antd';
import { useTranslation } from 'react-i18next';
import { clearAddressPatch, placeToStorePatch, type AddressClearPatch, type PlacePatch } from '../../lib/marketplace';

const MAPS_KEY = import.meta.env.VITE_GOOGLE_MAPS_BROWSER_KEY as string | undefined;

export interface AddressValue {
  address: string | null;
  lat: number | null;
  lng: number | null;
}

interface Props {
  value: AddressValue;
  /** A picked place (full patch) or a clear (location fields only, city untouched). */
  onChange: (patch: PlacePatch | AddressClearPatch) => void;
}

function Search({ value, onChange }: Props) {
  const { t } = useTranslation();
  const places = useMapsLibrary('places');
  const inputRef = useRef<InputRef>(null);
  const onChangeRef = useRef(onChange);
  useEffect(() => { onChangeRef.current = onChange; });

  useEffect(() => {
    const el = inputRef.current?.input;
    if (!places || !el) return;
    const ac = new places.Autocomplete(el, {
      fields: ['formatted_address', 'geometry', 'place_id', 'address_components'],
    });
    const listener = ac.addListener('place_changed', () => {
      const place = ac.getPlace();
      if (place?.geometry) onChangeRef.current(placeToStorePatch(place));
    });
    return () => listener.remove();
  }, [places]);

  return (
    <Input
      ref={inputRef}
      defaultValue={value.address ?? ''}
      key={value.address ?? ''}
      placeholder={t('market.store.addressPlaceholder')}
      disabled={!places}
      maxLength={200}
    />
  );
}

export default function StoreAddressField({ value, onChange }: Props) {
  const { t } = useTranslation();
  if (!MAPS_KEY) {
    return <Input disabled value={value.address ?? ''} placeholder={t('market.store.addressNoKey')} />;
  }
  const hasPin = value.lat != null && value.lng != null;
  return (
    <APIProvider apiKey={MAPS_KEY} libraries={['places']}>
      <Space direction="vertical" size={8} style={{ width: '100%' }}>
        <Search value={value} onChange={onChange} />
        {hasPin && (
          <>
            <div style={{ height: 240 }}>
              <Map
                center={{ lat: value.lat!, lng: value.lng! }}
                zoom={15}
                gestureHandling="cooperative"
                disableDefaultUI
              >
                <Marker position={{ lat: value.lat!, lng: value.lng! }} />
              </Map>
            </div>
            <Button type="link" size="small" style={{ padding: 0 }} onClick={() => onChange(clearAddressPatch())}>
              {t('market.store.removeAddress')}
            </Button>
          </>
        )}
      </Space>
    </APIProvider>
  );
}
