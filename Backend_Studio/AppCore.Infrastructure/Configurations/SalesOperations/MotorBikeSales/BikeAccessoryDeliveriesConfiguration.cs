//===============================================================
// Namespaces
//===============================================================

using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using AppCore.Domain.Entities.SalesOperations.MotorBikeSales;


//===============================================================
// Namespace
//===============================================================

namespace AppCore.Infrastructure.Configurations.SalesOperations.MotorBikeSales;


//===============================================================
// Accessories Delivery : EF configuration (table made by
// BikeAccessoryDeliveries_Engine.sql; hand-written, no Code Sync).
//===============================================================

public class BikeAccessoryDeliveriesConfiguration
    : IEntityTypeConfiguration<BikeAccessoryDeliveries>
{
    public void Configure(EntityTypeBuilder<BikeAccessoryDeliveries> builder)
    {
        builder.ToTable("BikeAccessoryDeliveries");

        builder.HasKey(x => x.BikeAccessoryDeliveryId);

        builder.Property(x => x.BikeAccessoryDeliveryId).ValueGeneratedOnAdd();

        builder.Property(x => x.DeliveryNo).IsRequired().HasMaxLength(30);
        builder.Property(x => x.DeliveryDate).IsRequired().HasColumnType("date");
        builder.Property(x => x.SalesInvoiceNo).IsRequired().HasMaxLength(50);
        builder.Property(x => x.ReceivedBy).IsRequired().HasMaxLength(20);
        builder.Property(x => x.ReceiverName).IsRequired().HasMaxLength(150);
        builder.Property(x => x.ReceiverPhone).IsRequired().HasMaxLength(20);
        builder.Property(x => x.Remarks).IsRequired().HasMaxLength(1000);
        builder.Property(x => x.VoucherNo).IsRequired().HasMaxLength(60);
    }
}
