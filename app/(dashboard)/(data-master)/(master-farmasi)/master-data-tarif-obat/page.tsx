'use client'; // Jangan lupa tambahkan ini karena kita menggunakan useState

// import ProdukObatPage from '@/features/data-master/umum/master-farmasi/produk-obat/page';
import TarifObatPage from '@/features/data-master/farmasi/tarif-obat/page';

export default function MasterDataTarifObatWorksheet() {
  // Fungsi untuk me-render komponen berdasarkan tab yang aktif
  const renderContent = () => {
        return <TarifObatPage />;
  };

  return (
    <>   
        {/* Area Konten Dinamis */}
        <div className="mt-4 md:mt-6">
          {renderContent()}
        </div>
    </>
  );
}