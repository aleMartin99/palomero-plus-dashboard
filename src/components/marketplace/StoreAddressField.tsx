import { useEffect, useRef, useState } from 'react';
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

function setInputText(el: HTMLInputElement, text: string) {
  if (el.value !== text) el.value = text;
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
    const before = new Set(document.querySelectorAll('.pac-container'));
    return () => {
      listener.remove();
      document.querySelectorAll('.pac-container').forEach((n) => { if (!before.has(n)) n.remove(); });
    };
  }, [places]);

  // Keep the text in sync with the saved/picked address without remounting the input.
  const address = value.address ?? '';
  useEffect(() => {
    const el = inputRef.current?.input;
    if (el) setInputText(el, address);
  }, [address]);

  return (
    <Input
      ref={inputRef}
      defaultValue={address}
      onKeyDown={(e) => { if (e.key === 'Enter') e.preventDefault(); }}
      placeholder={t('market.store.addressPlaceholder')}
      disabled={!places}
      maxLength={200}
    />
  );
}

export default function StoreAddressField({ value, onChange }: Props) {
  const { t } = useTranslation();
  const [failed, setFailed] = useState(false);
  if (!MAPS_KEY) {
    return <Input disabled value={value.address ?? ''} placeholder={t('market.store.addressNoKey')} />;
  }
  if (failed) {
    return <Input disabled value={value.address ?? ''} placeholder={t('market.store.addressLoadError')} />;
  }
  const hasPin = value.lat != null && value.lng != null;
  return (
    <APIProvider apiKey={MAPS_KEY} libraries={['places']} onError={() => setFailed(true)}>
      <Space direction="vertical" size={8} style={{ width: '100%' }}>
        <Search value={value} onChange={onChange} />
        {hasPin && (
          <>
            <div style={{ height: 240 }}>
              <Map
                key={`${value.lat},${value.lng}`}
                defaultCenter={{ lat: value.lat!, lng: value.lng! }}
                defaultZoom={15}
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
