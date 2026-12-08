import { responsiveProps, retryWithoutSrcSet } from '../lib/responsiveImage'

type PicProps = {
  src: string
  alt: string
  /** how wide it is shown (a CSS `sizes` value): lets a small tile take the small copy of the photo */
  sizes?: string
  /** CSS object-position, when the photo is cropped */
  focus?: string
  className?: string
  eager?: boolean
}

/** A photo from public/media. */
export function Pic({ src, alt, sizes, focus, className, eager }: PicProps) {
  return (
    <img
      className={className}
      src={src}
      alt={alt}
      {...responsiveProps(src, sizes)}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      draggable={false}
      style={focus ? { objectPosition: focus } : undefined}
      onError={(e) => void retryWithoutSrcSet(e.currentTarget)}
    />
  )
}
