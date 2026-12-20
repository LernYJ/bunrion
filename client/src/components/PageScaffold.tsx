import type { ReactNode } from 'react';
import { Box, Card, CardContent, Chip, Stack, Typography } from '@mui/material';

export type PageScaffoldProps = {
  audience: '시민' | '담당자';
  title: string;
  routePath: string;
  description: string;
  sharedTypeNote: string;
  actions?: ReactNode;
};

export function PageScaffold({
  audience,
  title,
  routePath,
  description,
  sharedTypeNote,
  actions,
}: PageScaffoldProps) {
  return (
    <Card>
      <CardContent sx={{ p: { xs: 3, sm: 4 } }}>
        <Stack spacing={2.5}>
          <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
            <Chip
              label={audience}
              size="small"
              sx={{
                bgcolor: audience === '시민' ? 'primary.light' : '#EFF6FF',
                color: audience === '시민' ? 'primary.dark' : 'secondary.main',
                fontWeight: 600,
              }}
            />
            <Typography
              variant="body2"
              className="tabular-nums"
              sx={{
                color: 'text.secondary',
                fontFamily: 'monospace',
                bgcolor: '#F8FAFC',
                px: 1.25,
                py: 0.375,
                borderRadius: 1.5,
                border: '1px solid #E2E8F0',
              }}
            >
              {routePath}
            </Typography>
          </Stack>

          <Box>
            <Typography variant="h1" component="h1" gutterBottom>
              {title}
            </Typography>
            <Typography variant="body1" color="text.secondary">
              {description}
            </Typography>
          </Box>

          <Box
            sx={{
              p: 2,
              borderRadius: 2,
              bgcolor: '#F8FAFC',
              border: '1px solid #E2E8F0',
            }}
          >
            <Typography variant="body2" color="text.secondary">
              {sharedTypeNote}
            </Typography>
          </Box>

          {actions && (
            <Stack direction="row" spacing={1.5} useFlexGap sx={{ flexWrap: 'wrap' }}>
              {actions}
            </Stack>
          )}
        </Stack>
      </CardContent>
    </Card>
  );
}
