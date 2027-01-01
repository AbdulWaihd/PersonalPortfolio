using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Portfolio.Api.Modules.Auth.Domain;

namespace Portfolio.Api.Modules.Auth.Infrastructure;

public sealed class AdminUserConfiguration : IEntityTypeConfiguration<AdminUser>
{
    public void Configure(EntityTypeBuilder<AdminUser> builder)
    {
        builder.ToTable("admin_users");
        builder.HasKey(user => user.Id);
        builder.HasIndex(user => user.Email).IsUnique();
        builder.Property(user => user.Id).HasColumnName("id").HasDefaultValueSql("gen_random_uuid()");
        builder.Property(user => user.Email).HasColumnName("email").IsRequired();
        builder.Property(user => user.PasswordHash).HasColumnName("password_hash").IsRequired();
        builder.Property(user => user.CreatedAt).HasColumnName("created_at").HasDefaultValueSql("now()");
        builder.Property(user => user.LastLoginAt).HasColumnName("last_login_at");
    }
}
