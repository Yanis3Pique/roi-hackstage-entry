import django.db.models.deletion
import uuid
from django.db import migrations, models


class Migration(migrations.Migration):

    initial = True

    dependencies = [
    ]

    operations = [
        migrations.CreateModel(
            name='Campaign',
            fields=[
                ('id', models.UUIDField(default=uuid.uuid4, editable=False, primary_key=True, serialize=False)),
                ('brief', models.JSONField()),
                ('original_query', models.JSONField(null=True)),
                ('catalog_version', models.CharField(max_length=64)),
            ],
        ),
        migrations.CreateModel(
            name='Vote',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('clip', models.CharField(max_length=200)),
                ('verdict', models.CharField(max_length=5)),
                ('campaign', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, to='backend.campaign')),
            ],
            options={
                'constraints': [models.UniqueConstraint(fields=('campaign', 'clip'), name='one_vote_per_clip')],
            },
        ),
    ]
